-- DC-01 — Diagnóstico Completo ZABATAINA: a entrevista que a equipa preenche
-- durante a videochamada (marcada pelo Cal.com depois do pagamento PayPal) e
-- de onde sai o relatório do cliente. Uma linha por diagnóstico; as respostas
-- são um objecto JSON validado pelo código (lib/diagnostico-completo/modelo.ts).
create table if not exists public.diagnosticos_completos (
  id uuid primary key default gen_random_uuid(),
  encomenda_id uuid unique references public.loja_encomendas(id) on delete set null,
  deal_id uuid references public.deals(id) on delete set null,
  produto_id text not null default 'diagnostico-completo' check (produto_id ~ '^[a-z0-9-]{3,60}$'),
  empresa text not null check (char_length(trim(empresa)) between 1 and 160),
  estado text not null default 'por_fazer' check (estado in ('por_fazer', 'em_curso', 'concluido')),
  respostas jsonb not null default '{}'::jsonb check (jsonb_typeof(respostas) = 'object' and pg_column_size(respostas) < 65536),
  criado_por uuid references auth.users(id) on delete set null default auth.uid(),
  criado_em timestamptz not null default now(),
  actualizado_em timestamptz not null default now(),
  concluido_em timestamptz
);
create index if not exists diagnosticos_completos_recentes on public.diagnosticos_completos (actualizado_em desc);

alter table public.diagnosticos_completos enable row level security;
drop policy if exists diagnosticos_completos_ler on public.diagnosticos_completos;
create policy diagnosticos_completos_ler on public.diagnosticos_completos for select to authenticated using (public.is_staff());
revoke all on public.diagnosticos_completos from public, anon, authenticated;
grant select on public.diagnosticos_completos to authenticated;

-- Abrir: a partir de uma encomenda paga (idempotente) ou à mão, só com o nome.
create or replace function public.diagnostico_completo_abrir(p_encomenda uuid, p_empresa text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_id uuid;
  v_deal uuid;
  v_produto text := 'diagnostico-completo';
  v_empresa text := nullif(trim(coalesce(p_empresa, '')), '');
begin
  perform public.exigir_papel(array['admin', 'comercial']::public.user_role[]);
  if p_encomenda is not null then
    select id into v_id from public.diagnosticos_completos where encomenda_id = p_encomenda;
    if v_id is not null then
      return v_id;
    end if;
    select e.deal_id, e.produto_id into v_deal, v_produto
      from public.loja_encomendas e where e.id = p_encomenda and e.estado = 'paga';
    if not found then
      raise exception 'encomenda não paga ou inexistente' using errcode = '22023';
    end if;
    if v_empresa is null then
      select o.name into v_empresa
        from public.deals d join public.organisations o on o.id = d.organisation_id where d.id = v_deal;
    end if;
  end if;
  insert into public.diagnosticos_completos (encomenda_id, deal_id, produto_id, empresa)
  values (p_encomenda, v_deal, v_produto, left(coalesce(v_empresa, 'Cliente'), 160))
  returning id into v_id;
  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id)
  values (auth.uid(), 'user', 'diagnostico_completo.abrir', 'diagnostico_completo', v_id::text);
  return v_id;
end;
$$;

-- Guardar durante a chamada; `p_concluir` fecha o diagnóstico e liberta o relatório.
create or replace function public.diagnostico_completo_guardar(p_id uuid, p_empresa text, p_respostas jsonb, p_concluir boolean)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  perform public.exigir_papel(array['admin', 'comercial']::public.user_role[]);
  if jsonb_typeof(p_respostas) <> 'object' then
    raise exception 'respostas inválidas' using errcode = '22023';
  end if;
  update public.diagnosticos_completos
     set respostas = p_respostas,
         empresa = coalesce(nullif(left(trim(coalesce(p_empresa, '')), 160), ''), empresa),
         estado = case when p_concluir then 'concluido' else 'em_curso' end,
         concluido_em = case when p_concluir then now() else concluido_em end,
         actualizado_em = now()
   where id = p_id;
  if not found then
    raise exception 'diagnóstico inexistente' using errcode = 'P0002';
  end if;
  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after)
  values (auth.uid(), 'user', 'diagnostico_completo.guardar', 'diagnostico_completo', p_id::text,
          jsonb_build_object('concluido', p_concluir));
end;
$$;

revoke all on function public.diagnostico_completo_abrir(uuid, text) from public, anon;
revoke all on function public.diagnostico_completo_guardar(uuid, text, jsonb, boolean) from public, anon;
grant execute on function public.diagnostico_completo_abrir(uuid, text) to authenticated;
grant execute on function public.diagnostico_completo_guardar(uuid, text, jsonb, boolean) to authenticated;
