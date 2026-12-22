-- ============================================================================
-- 0047 — Cancelar, apagar (reciclagem) e recuperar diagnósticos, em lote
-- ============================================================================
-- 1. Cancelar usa o `arquivado_em` da 0026 e passa a guardar um motivo. Sai da
--    fila «por rever», continua no histórico e pode ser reposto.
-- 2. Apagar é uma marca (`apagado_em`), não um DELETE. As políticas de leitura
--    deixam de mostrar o que está marcado: qualquer ecrã que leia pela sessão
--    fica certo sem ter de se lembrar de filtrar.
-- 3. Eliminar de vez só aceita o que já está na reciclagem. Leva a submissão
--    (respostas) e o diagnóstico; o contacto e os consentimentos ficam.
-- 4. A oportunidade ligada só acompanha se for pedido e se não tiver proposta,
--    factura nem encomenda, nem estiver ganha.
-- Não há limpeza automática: os 30 dias são o prazo mostrado no painel.
-- Tudo fica no audit_log. Idempotente: pode correr mais do que uma vez.

set lock_timeout = '4s';

alter table public.diagnostics
  add column if not exists arquivado_motivo text,
  add column if not exists apagado_em timestamptz,
  add column if not exists apagado_por uuid references auth.users(id) on delete set null;
alter table public.deals
  add column if not exists apagado_em timestamptz,
  add column if not exists apagado_por uuid references auth.users(id) on delete set null;

alter table public.diagnostics drop constraint if exists diagnostics_arquivado_motivo_valido;
alter table public.diagnostics add constraint diagnostics_arquivado_motivo_valido
  check (arquivado_motivo is null or arquivado_motivo in ('teste', 'duplicado', 'sem_interesse', 'outro'));

create index if not exists diagnostics_reciclagem_idx on public.diagnostics (apagado_em desc) where apagado_em is not null;

-- ---------------------------------------------------------------- leitura
drop policy if exists diagnostics_select on public.diagnostics;
create policy diagnostics_select on public.diagnostics
  for select to authenticated using (public.is_staff() and apagado_em is null);
drop policy if exists deals_select on public.deals;
create policy deals_select on public.deals
  for select to authenticated using (public.is_staff() and apagado_em is null);

-- ---------------------------------------------------------------- guarda
-- Um diagnóstico cancelado ou apagado não se aprova nem segue: repõe-se antes.
create or replace function public.bloquear_diagnostico_fora_de_circulacao()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.state is distinct from old.state and (old.arquivado_em is not null or old.apagado_em is not null) then
    raise exception 'Este diagnóstico está cancelado. Reponha-o antes de decidir.' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke all on function public.bloquear_diagnostico_fora_de_circulacao() from public, anon, authenticated;

drop trigger if exists diagnostics_fora_de_circulacao on public.diagnostics;
create trigger diagnostics_fora_de_circulacao
  before update of state on public.diagnostics
  for each row execute function public.bloquear_diagnostico_fora_de_circulacao();

-- ---------------------------------------------------------------- acções
create or replace function public.gerir_diagnosticos(
  p_ids uuid[],
  p_accao text,
  p_motivo text default null,
  p_com_oportunidade boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
set lock_timeout = '4s'
as $$
declare
  v_d record;
  v_deal public.deals%rowtype;
  v_feitos int := 0;
  v_oportunidades int := 0;
  v_mantidas int := 0;
  v_com_deal boolean;
begin
  if p_accao in ('cancelar', 'repor') then
    perform public.exigir_papel(array['admin', 'comercial']::public.user_role[]);
  elsif p_accao in ('apagar', 'recuperar', 'eliminar') then
    perform public.exigir_papel(array['admin']::public.user_role[]);
  else
    perform public.exigir_papel(array['admin']::public.user_role[]);
    raise exception 'Acção desconhecida.' using errcode = '22023';
  end if;
  if coalesce(cardinality(p_ids), 0) = 0 then
    raise exception 'Escolha pelo menos um diagnóstico.' using errcode = '22023';
  end if;
  if cardinality(p_ids) > 100 then
    raise exception 'No máximo 100 diagnósticos de cada vez.' using errcode = '22023';
  end if;
  if p_accao = 'cancelar' and (p_motivo is null or p_motivo not in ('teste', 'duplicado', 'sem_interesse', 'outro')) then
    raise exception 'Escolha o motivo.' using errcode = '22023';
  end if;

  -- Só entram os que estão no estado de partida certo; repetir não faz nada.
  for v_d in
    select d.id, d.response_id, d.apagado_em
      from public.diagnostics d
     where d.id = any(p_ids)
       and case p_accao
             when 'cancelar' then d.apagado_em is null and d.arquivado_em is null
             when 'repor' then d.apagado_em is null and d.arquivado_em is not null
             when 'apagar' then d.apagado_em is null
             else d.apagado_em is not null
           end
     order by d.id
       for update
  loop
    v_com_deal := false;
    v_deal := null;

    if p_accao = 'cancelar' then
      update public.diagnostics set arquivado_em = now(), arquivado_motivo = p_motivo where id = v_d.id;

    elsif p_accao = 'repor' then
      update public.diagnostics set arquivado_em = null, arquivado_motivo = null where id = v_d.id;

    elsif p_accao = 'apagar' then
      if p_com_oportunidade then
        select * into v_deal from public.deals
         where source_response_id = v_d.response_id and apagado_em is null for update;
        if found then
          if v_deal.stage = 'ganho'
             or exists (select 1 from public.propostas p where p.deal_id = v_deal.id)
             or exists (select 1 from public.facturacao f where f.deal_id = v_deal.id)
             or exists (select 1 from public.loja_encomendas e where e.deal_id = v_deal.id) then
            v_mantidas := v_mantidas + 1;
          else
            update public.deals set apagado_em = now(), apagado_por = auth.uid() where id = v_deal.id;
            v_com_deal := true;
          end if;
        end if;
      end if;
      update public.diagnostics set apagado_em = now(), apagado_por = auth.uid() where id = v_d.id;

    elsif p_accao = 'recuperar' then
      -- `now()` é o mesmo na transacção: a oportunidade apagada em conjunto tem a mesma hora.
      update public.deals set apagado_em = null, apagado_por = null
       where source_response_id = v_d.response_id and apagado_em = v_d.apagado_em;
      v_com_deal := found;
      update public.diagnostics set apagado_em = null, apagado_por = null where id = v_d.id;

    else -- eliminar
      begin
        delete from public.deals where source_response_id = v_d.response_id and apagado_em = v_d.apagado_em;
        v_com_deal := found;
      exception when foreign_key_violation then
        raise exception 'Uma das oportunidades já tem factura. Recupere-a em vez de a eliminar.' using errcode = '23503';
      end;
      delete from public.responses where id = v_d.response_id;
    end if;

    if v_com_deal then v_oportunidades := v_oportunidades + 1; end if;
    v_feitos := v_feitos + 1;
    insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after)
    values (auth.uid(), 'user', 'diagnostico.' || p_accao, 'diagnostic', v_d.id::text,
            jsonb_strip_nulls(jsonb_build_object(
              'motivo', case when p_accao = 'cancelar' then p_motivo end,
              'com_oportunidade', case when v_com_deal then true end)));
  end loop;

  if v_feitos = 0 then
    raise exception 'Nada para fazer: os registos já mudaram.' using errcode = 'P0002';
  end if;
  return jsonb_build_object('feitos', v_feitos, 'oportunidades', v_oportunidades, 'mantidas', v_mantidas);
end;
$$;

-- ---------------------------------------------------------------- reciclagem
create or replace function public.listar_diagnosticos_apagados()
returns table (id uuid, name text, email text, tier text, score int, created_at timestamptz, apagado_em timestamptz, com_oportunidade boolean)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
#variable_conflict use_column
begin
  perform public.exigir_papel(array['admin']::public.user_role[]);
  return query
    select d.id, c.name::text, c.email::text, d.tier, d.score, d.created_at, d.apagado_em,
           exists (select 1 from public.deals o where o.source_response_id = d.response_id and o.apagado_em = d.apagado_em)
      from public.diagnostics d
      join public.responses r on r.id = d.response_id
      join public.contacts c on c.id = r.contact_id
     where d.apagado_em is not null
     order by d.apagado_em desc
     limit 200;
end;
$$;

revoke all on function public.gerir_diagnosticos(uuid[], text, text, boolean) from public, anon;
revoke all on function public.listar_diagnosticos_apagados() from public, anon;
grant execute on function public.gerir_diagnosticos(uuid[], text, text, boolean) to authenticated;
grant execute on function public.listar_diagnosticos_apagados() to authenticated;

reset lock_timeout;

notify pgrst, 'reload schema';
