-- MEM-01 — Memória fixa dos agentes: notas que a equipa escreve para um agente
-- (ou para todos, agente = '*') e que entram em cada pedido. A memória de
-- episódios (respostas e decisões) já vive em agentes_relatorios e
-- agentes_accoes; esta tabela é só o que uma pessoa decidiu fixar.
create table if not exists public.agentes_memoria (
  id uuid primary key default gen_random_uuid(),
  agente text not null check (agente = '*' or agente ~ '^(AG-[0-9]{2}|CF[0-9]{2}|WX[0-9]{2})$'),
  nota text not null check (char_length(trim(nota)) between 3 and 500),
  criado_por uuid references auth.users(id) on delete set null default auth.uid(),
  criado_em timestamptz not null default now(),
  arquivada_em timestamptz
);
create index if not exists agentes_memoria_agente on public.agentes_memoria (agente, criado_em desc) where arquivada_em is null;

alter table public.agentes_memoria enable row level security;
drop policy if exists agentes_memoria_ler on public.agentes_memoria;
create policy agentes_memoria_ler on public.agentes_memoria for select to authenticated using (public.is_staff());
revoke all on public.agentes_memoria from public, anon, authenticated;
grant select on public.agentes_memoria to authenticated;

-- Escrever e arquivar: só administradores, com registo na auditoria.
create or replace function public.memoria_agente_guardar(p_agente text, p_nota text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_id uuid;
begin
  perform public.exigir_papel(array['admin']::public.user_role[]);
  if (select count(*) from public.agentes_memoria where agente = p_agente and arquivada_em is null) >= 30 then
    raise exception 'limite de 30 notas por agente' using errcode = 'P0001';
  end if;
  insert into public.agentes_memoria (agente, nota) values (p_agente, trim(p_nota)) returning id into v_id;
  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after)
  values (auth.uid(), 'user', 'agente.memoria_guardar', 'agente_memoria', v_id::text,
          jsonb_build_object('agente', p_agente));
  return v_id;
end;
$$;

create or replace function public.memoria_agente_arquivar(p_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  perform public.exigir_papel(array['admin']::public.user_role[]);
  update public.agentes_memoria set arquivada_em = now() where id = p_id and arquivada_em is null;
  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id)
  values (auth.uid(), 'user', 'agente.memoria_arquivar', 'agente_memoria', p_id::text);
end;
$$;

revoke all on function public.memoria_agente_guardar(text, text) from public, anon;
revoke all on function public.memoria_agente_arquivar(uuid) from public, anon;
grant execute on function public.memoria_agente_guardar(text, text) to authenticated;
grant execute on function public.memoria_agente_arquivar(uuid) to authenticated;
