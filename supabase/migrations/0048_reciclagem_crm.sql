-- ============================================================================
-- 0048 — Arquivar, apagar (reciclagem) e recuperar no CRM, em lote
-- ============================================================================
-- Oportunidades (deals), contactos e organizações passam a ter as opções que a
-- 0047 deu aos diagnósticos:
-- 1. Arquivar usa o `arquivado_em` da 0026: sai das listas, continua na base.
-- 2. Apagar é uma marca (`apagado_em`); as políticas de leitura escondem-na.
-- 3. Apagar um contacto leva as oportunidades e os diagnósticos dele, com a
--    mesma hora, e recuperar traz tudo de volta. Apagar uma organização deixa as
--    pessoas e as oportunidades: só ficam sem organização visível.
-- 4. O que está ganho ou tem proposta, factura ou encomenda nunca se apaga,
--    nem o contacto ou a organização a que pertence.
-- 5. Quem volta a responder, a comprar ou a ser ligado a uma oportunidade sai
--    da reciclagem e do arquivo sozinho: um pedido novo nunca fica escondido.
-- Não há limpeza automática. Tudo fica no audit_log. Idempotente.

set lock_timeout = '4s';

alter table public.contacts
  add column if not exists apagado_em timestamptz,
  add column if not exists apagado_por uuid references auth.users(id) on delete set null;
alter table public.organisations
  add column if not exists apagado_em timestamptz,
  add column if not exists apagado_por uuid references auth.users(id) on delete set null;

create index if not exists contacts_reciclagem_idx on public.contacts (apagado_em desc) where apagado_em is not null;
create index if not exists organisations_reciclagem_idx on public.organisations (apagado_em desc) where apagado_em is not null;
create index if not exists deals_reciclagem_idx on public.deals (apagado_em desc) where apagado_em is not null;

-- ---------------------------------------------------------------- leitura
drop policy if exists contacts_select on public.contacts;
create policy contacts_select on public.contacts
  for select to authenticated using (public.is_staff() and apagado_em is null);
drop policy if exists organisations_select on public.organisations;
create policy organisations_select on public.organisations
  for select to authenticated using (public.is_staff() and apagado_em is null);

-- ---------------------------------------------------------------- protecção
create or replace function public.oportunidade_protegida(p_deal_id uuid)
returns boolean
language sql
stable
set search_path = pg_catalog, public
as $$
  select exists (select 1 from public.deals d where d.id = p_deal_id and d.stage = 'ganho')
      or exists (select 1 from public.propostas p where p.deal_id = p_deal_id)
      or exists (select 1 from public.facturacao f where f.deal_id = p_deal_id)
      or exists (select 1 from public.loja_encomendas e where e.deal_id = p_deal_id);
$$;
revoke all on function public.oportunidade_protegida(uuid) from public, anon, authenticated;

create or replace function public.registo_crm_protegido(p_tabela text, p_id uuid)
returns boolean
language sql
stable
set search_path = pg_catalog, public
as $$
  select case p_tabela
    when 'deals' then public.oportunidade_protegida(p_id)
    when 'contacts' then exists (select 1 from public.loja_encomendas e where e.contact_id = p_id)
      or exists (select 1 from public.deals d where d.contact_id = p_id and public.oportunidade_protegida(d.id))
    else exists (select 1 from public.deals d where d.organisation_id = p_id and public.oportunidade_protegida(d.id))
  end;
$$;
revoke all on function public.registo_crm_protegido(text, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- guardas
-- Uma oportunidade ou um diagnóstico não volta à lista sem o contacto.
create or replace function public.exigir_contacto_em_circulacao()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_contacto uuid;
begin
  if old.apagado_em is null or new.apagado_em is not null then
    return new;
  end if;
  if tg_table_name = 'deals' then
    v_contacto := new.contact_id;
  else
    select contact_id into v_contacto from public.responses where id = new.response_id;
  end if;
  if exists (select 1 from public.contacts where id = v_contacto and apagado_em is not null) then
    raise exception 'O contacto deste registo está na reciclagem. Recupere primeiro o contacto.' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke all on function public.exigir_contacto_em_circulacao() from public, anon, authenticated;

drop trigger if exists deals_exigir_contacto on public.deals;
create trigger deals_exigir_contacto before update of apagado_em on public.deals
  for each row execute function public.exigir_contacto_em_circulacao();
drop trigger if exists diagnostics_exigir_contacto on public.diagnostics;
create trigger diagnostics_exigir_contacto before update of apagado_em on public.diagnostics
  for each row execute function public.exigir_contacto_em_circulacao();

-- Um pedido novo põe de volta em circulação quem estava apagado ou arquivado.
create or replace function public.repor_em_circulacao()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_contacto uuid;
  v_org uuid;
begin
  if tg_table_name = 'contacts' then
    v_org := new.organisation_id;
  elsif tg_table_name = 'deals' then
    v_org := new.organisation_id;
    v_contacto := new.contact_id;
  else
    v_contacto := new.contact_id;
  end if;

  if v_contacto is not null then
    update public.contacts set apagado_em = null, apagado_por = null, arquivado_em = null
     where id = v_contacto and (apagado_em is not null or arquivado_em is not null);
    if found then
      insert into public.audit_log (actor_type, action, entity_type, entity_id)
      values ('system', 'contacto.regressou', 'contacts', v_contacto::text);
    end if;
  end if;
  if v_org is not null then
    update public.organisations set apagado_em = null, apagado_por = null, arquivado_em = null
     where id = v_org and (apagado_em is not null or arquivado_em is not null);
    if found then
      insert into public.audit_log (actor_type, action, entity_type, entity_id)
      values ('system', 'organizacao.regressou', 'organisations', v_org::text);
    end if;
  end if;
  return null;
end;
$$;
revoke all on function public.repor_em_circulacao() from public, anon, authenticated;

drop trigger if exists responses_repor_contacto on public.responses;
create trigger responses_repor_contacto after insert on public.responses
  for each row execute function public.repor_em_circulacao();
drop trigger if exists deals_repor_ligados on public.deals;
create trigger deals_repor_ligados after insert on public.deals
  for each row execute function public.repor_em_circulacao();
drop trigger if exists contacts_repor_organizacao on public.contacts;
create trigger contacts_repor_organizacao after insert on public.contacts
  for each row execute function public.repor_em_circulacao();
drop trigger if exists contacts_repor_organizacao_nova on public.contacts;
create trigger contacts_repor_organizacao_nova after update of organisation_id on public.contacts
  for each row when (new.organisation_id is distinct from old.organisation_id)
  execute function public.repor_em_circulacao();

-- ---------------------------------------------------------------- acções
create or replace function public.gerir_crm(p_tabela text, p_ids uuid[], p_accao text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
set lock_timeout = '4s'
as $$
declare
  v_id uuid;
  v_hora timestamptz;
  v_n int;
  v_feitos int := 0;
  v_ligados int := 0;
  v_mantidos int := 0;
  v_deste int;
  v_prefixo text;
  v_onde text;
begin
  if p_accao in ('arquivar', 'repor') then
    perform public.exigir_papel(array['admin', 'comercial']::public.user_role[]);
  else
    perform public.exigir_papel(array['admin']::public.user_role[]);
  end if;
  v_prefixo := case p_tabela when 'deals' then 'oportunidade' when 'contacts' then 'contacto' when 'organisations' then 'organizacao' end;
  if v_prefixo is null then
    raise exception 'tabela_nao_permitida' using errcode = '22023';
  end if;
  v_onde := case p_accao
    when 'arquivar' then 'apagado_em is null and arquivado_em is null'
    when 'repor' then 'apagado_em is null and arquivado_em is not null'
    when 'apagar' then 'apagado_em is null'
    when 'recuperar' then 'apagado_em is not null'
    when 'eliminar' then 'apagado_em is not null'
  end;
  if v_onde is null then
    raise exception 'Acção desconhecida.' using errcode = '22023';
  end if;
  if coalesce(cardinality(p_ids), 0) = 0 then
    raise exception 'Escolha pelo menos um registo.' using errcode = '22023';
  end if;
  if cardinality(p_ids) > 100 then
    raise exception 'No máximo 100 registos de cada vez.' using errcode = '22023';
  end if;

  -- Só entram os que estão no estado de partida certo; repetir não faz nada.
  for v_id, v_hora in
    execute format('select id, apagado_em from public.%I where id = any($1) and %s order by id for update', p_tabela, v_onde) using p_ids
  loop
    v_deste := 0;
    if p_accao in ('apagar', 'eliminar') and public.registo_crm_protegido(p_tabela, v_id) then
      v_mantidos := v_mantidos + 1;
      continue;
    end if;

    if p_accao in ('arquivar', 'repor') then
      execute format('update public.%I set arquivado_em = case when $1 then now() end where id = $2', p_tabela) using p_accao = 'arquivar', v_id;

    elsif p_accao = 'apagar' then
      if p_tabela = 'contacts' then
        update public.deals set apagado_em = now(), apagado_por = auth.uid() where contact_id = v_id and apagado_em is null;
        get diagnostics v_deste = row_count;
        update public.diagnostics d set apagado_em = now(), apagado_por = auth.uid()
          from public.responses r where r.id = d.response_id and r.contact_id = v_id and d.apagado_em is null;
        get diagnostics v_n = row_count;
        v_deste := v_deste + v_n;
      end if;
      execute format('update public.%I set apagado_em = now(), apagado_por = auth.uid() where id = $1', p_tabela) using v_id;

    elsif p_accao = 'recuperar' then
      -- Primeiro o próprio: os ligados só voltam com o contacto em circulação.
      execute format('update public.%I set apagado_em = null, apagado_por = null where id = $1', p_tabela) using v_id;
      if p_tabela = 'contacts' then
        update public.deals set apagado_em = null, apagado_por = null where contact_id = v_id and apagado_em = v_hora;
        get diagnostics v_deste = row_count;
        update public.diagnostics d set apagado_em = null, apagado_por = null
          from public.responses r where r.id = d.response_id and r.contact_id = v_id and d.apagado_em = v_hora;
        get diagnostics v_n = row_count;
        v_deste := v_deste + v_n;
      end if;

    else -- eliminar
      if p_tabela = 'contacts' then
        select (select count(*) from public.deals where contact_id = v_id)
             + (select count(*) from public.diagnostics d join public.responses r on r.id = d.response_id where r.contact_id = v_id)
          into v_deste;
      end if;
      execute format('delete from public.%I where id = $1', p_tabela) using v_id;
    end if;

    v_feitos := v_feitos + 1;
    v_ligados := v_ligados + v_deste;
    insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after)
    values (auth.uid(), 'user', v_prefixo || '.' || case p_accao when 'apagar' then 'reciclar' else p_accao end,
            case p_tabela when 'deals' then 'deal' else p_tabela end, v_id::text,
            case when v_deste > 0 then jsonb_build_object('ligados', v_deste) end);
  end loop;

  if v_feitos + v_mantidos = 0 then
    raise exception 'Nada para fazer: os registos já mudaram.' using errcode = 'P0002';
  end if;
  return jsonb_build_object('feitos', v_feitos, 'ligados', v_ligados, 'mantidos', v_mantidos);
end;
$$;

-- ---------------------------------------------------------------- o que vai ser afectado
create or replace function public.impacto_crm(p_tabela text, p_ids uuid[])
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  perform public.exigir_papel(array['admin']::public.user_role[]);
  if p_tabela not in ('deals', 'contacts', 'organisations') or coalesce(cardinality(p_ids), 0) not between 1 and 100 then
    raise exception 'pedido_invalido' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'protegidos', (select count(*) from unnest(p_ids) i where public.registo_crm_protegido(p_tabela, i)),
    'pessoas', case when p_tabela = 'organisations'
      then (select count(*) from public.contacts where organisation_id = any(p_ids) and apagado_em is null) else 0 end,
    'oportunidades', case p_tabela
      when 'contacts' then (select count(*) from public.deals where contact_id = any(p_ids) and not public.registo_crm_protegido('contacts', contact_id))
      when 'organisations' then (select count(*) from public.deals where organisation_id = any(p_ids) and apagado_em is null)
      else 0 end,
    'diagnosticos', case when p_tabela = 'contacts'
      then (select count(*) from public.diagnostics d join public.responses r on r.id = d.response_id
             where r.contact_id = any(p_ids) and not public.registo_crm_protegido('contacts', r.contact_id)) else 0 end
  );
end;
$$;

-- ---------------------------------------------------------------- reciclagem
create or replace function public.listar_crm_apagados(p_tabela text)
returns table (id uuid, nome text, detalhe text, apagado_em timestamptz, ligados int)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
#variable_conflict use_column
begin
  perform public.exigir_papel(array['admin']::public.user_role[]);
  if p_tabela = 'deals' then
    return query
      select d.id, c.name::text, d.stage::text, d.apagado_em, 0
        from public.deals d join public.contacts c on c.id = d.contact_id
       where d.apagado_em is not null order by d.apagado_em desc limit 200;
  elsif p_tabela = 'contacts' then
    return query
      select c.id, c.name::text, c.email::text, c.apagado_em,
             ((select count(*) from public.deals d where d.contact_id = c.id and d.apagado_em = c.apagado_em)
            + (select count(*) from public.diagnostics g join public.responses r on r.id = g.response_id
                where r.contact_id = c.id and g.apagado_em = c.apagado_em))::int
        from public.contacts c where c.apagado_em is not null order by c.apagado_em desc limit 200;
  elsif p_tabela = 'organisations' then
    return query
      select o.id, o.name::text, o.normalized_domain::text, o.apagado_em, 0
        from public.organisations o where o.apagado_em is not null order by o.apagado_em desc limit 200;
  else
    raise exception 'tabela_nao_permitida' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.gerir_crm(text, uuid[], text) from public, anon;
revoke all on function public.impacto_crm(text, uuid[]) from public, anon;
revoke all on function public.listar_crm_apagados(text) from public, anon;
grant execute on function public.gerir_crm(text, uuid[], text) to authenticated;
grant execute on function public.impacto_crm(text, uuid[]) to authenticated;
grant execute on function public.listar_crm_apagados(text) to authenticated;

reset lock_timeout;

notify pgrst, 'reload schema';
