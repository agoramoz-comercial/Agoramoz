-- 0030 — Agenda manual: reuniões criadas na consola (além das do Cal.com).
-- Ligadas a um contacto, a uma organização e/ou a uma oportunidade. Lê a
-- equipa (RLS); escreve-se só pelo servidor, com o papel verificado.

create table if not exists public.agenda (
  id uuid primary key default extensions.gen_random_uuid(),
  titulo text not null check (length(trim(titulo)) between 1 and 200),
  inicio timestamptz not null,
  fim timestamptz,
  local text check (local is null or length(local) <= 500),
  notas text check (notas is null or length(notas) <= 2000),
  estado text not null default 'marcada' check (estado in ('marcada', 'realizada', 'cancelada')),
  contact_id uuid references public.contacts(id) on delete set null,
  organisation_id uuid references public.organisations(id) on delete set null,
  deal_id uuid references public.deals(id) on delete set null,
  criado_por uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint agenda_fim_depois check (fim is null or fim >= inicio)
);

create index if not exists agenda_inicio_idx on public.agenda (inicio);
create index if not exists agenda_deal_idx on public.agenda (deal_id);
create index if not exists agenda_contact_idx on public.agenda (contact_id);

drop trigger if exists agenda_set_updated_at on public.agenda;
create trigger agenda_set_updated_at before update on public.agenda
  for each row execute function public.set_updated_at();

alter table public.agenda enable row level security;
drop policy if exists agenda_select on public.agenda;
create policy agenda_select on public.agenda
  for select to authenticated using (public.is_staff());

revoke all on public.agenda from public, anon, authenticated;
grant select on public.agenda to authenticated;
