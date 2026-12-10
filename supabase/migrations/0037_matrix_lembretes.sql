-- ============================================================================
-- 0037 — Made In Mindset: preferências de lembretes por e-mail
-- ============================================================================
-- Desligados por omissão: só recebe quem marca. A pessoa só pode mexer nos dois
-- interruptores; as datas do último envio são escritas pelo servidor (cron, com
-- a chave de serviço). Apagar a conta apaga a linha.
-- ============================================================================

create table if not exists public.matrix_preferencias (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  lembrete_diario boolean not null default false,
  lembrete_semanal boolean not null default false,
  ultimo_diario date,
  ultimo_semanal date,
  actualizado_em timestamptz not null default now()
);
create index if not exists matrix_preferencias_activas on public.matrix_preferencias (owner_id)
  where lembrete_diario or lembrete_semanal;

drop trigger if exists matrix_preferencias_tocar on public.matrix_preferencias;
create trigger matrix_preferencias_tocar before update on public.matrix_preferencias
  for each row execute function public.matrix_tocar();
drop trigger if exists matrix_preferencias_dono on public.matrix_preferencias;
create trigger matrix_preferencias_dono before update on public.matrix_preferencias
  for each row execute function public.matrix_dono_fixo();

alter table public.matrix_preferencias enable row level security;
alter table public.matrix_preferencias force row level security;
revoke all on public.matrix_preferencias from public, anon, authenticated;
grant select, delete on public.matrix_preferencias to authenticated;
-- Só os interruptores: a pessoa não escreve as datas de envio.
grant insert (owner_id, lembrete_diario, lembrete_semanal) on public.matrix_preferencias to authenticated;
grant update (lembrete_diario, lembrete_semanal) on public.matrix_preferencias to authenticated;
drop policy if exists matrix_preferencias_dono on public.matrix_preferencias;
create policy matrix_preferencias_dono on public.matrix_preferencias for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
