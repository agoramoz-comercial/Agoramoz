-- 0045 — Casos: sectores de actuação e clientes de cada sector.
--
-- A página pública /casos mostra, por sector, os logótipos dos clientes num
-- carrossel automático. A equipa gere tudo em /admin/casos:
--   casos_sectores → nome (pt/en), descrição, ordem, visível
--   casos_clientes → empresa, logótipo (PNG/WebP sem fundo), ligação, ordem
-- Leitura e escrita pelo servidor (service role) depois de confirmar a sessão;
-- a sessão da equipa pode ler. Os logótipos ficam num bucket público de leitura
-- (são publicados no site) e só a equipa escreve.

create table if not exists public.casos_sectores (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(id) <= 60),
  nome_pt text not null check (char_length(trim(nome_pt)) between 2 and 80),
  nome_en text not null default '' check (char_length(nome_en) <= 80),
  descricao_pt text not null default '' check (char_length(descricao_pt) <= 400),
  descricao_en text not null default '' check (char_length(descricao_en) <= 400),
  ordem integer not null default 0,
  visivel boolean not null default true,
  criado_em timestamptz not null default now(),
  actualizado_em timestamptz not null default now()
);

create table if not exists public.casos_clientes (
  id uuid primary key default gen_random_uuid(),
  sector_id text not null references public.casos_sectores(id) on delete cascade,
  nome text not null check (char_length(trim(nome)) between 2 and 120),
  logo_path text,
  url text check (url is null or url ~ '^https://'),
  ordem integer not null default 0,
  visivel boolean not null default true,
  criado_em timestamptz not null default now()
);
create index if not exists casos_clientes_sector on public.casos_clientes (sector_id, ordem);

alter table public.casos_sectores enable row level security;
alter table public.casos_clientes enable row level security;
drop policy if exists casos_sectores_ler on public.casos_sectores;
create policy casos_sectores_ler on public.casos_sectores for select to authenticated using (public.is_staff());
drop policy if exists casos_clientes_ler on public.casos_clientes;
create policy casos_clientes_ler on public.casos_clientes for select to authenticated using (public.is_staff());
revoke all on public.casos_sectores from public, anon, authenticated;
revoke all on public.casos_clientes from public, anon, authenticated;
grant select on public.casos_sectores to authenticated;
grant select on public.casos_clientes to authenticated;

-- Sectores iniciais: os mesmos da página /setores. Sem clientes: só entram os reais.
insert into public.casos_sectores (id, nome_pt, nome_en, ordem) values
  ('servicos-b2b', 'Serviços B2B', 'B2B services', 1),
  ('logistica', 'Logística e transportes', 'Logistics and transport', 2),
  ('energia-mineracao', 'Energia, mineração e serviços industriais', 'Energy, mining and industrial services', 3),
  ('construcao', 'Construção e imobiliário', 'Construction and real estate', 4),
  ('agronegocio', 'Agricultura e agronegócio', 'Agriculture and agribusiness', 5),
  ('desenvolvimento', 'Desenvolvimento internacional', 'International development', 6)
on conflict (id) do nothing;

-- Logótipos: leitura pública, escrita só da equipa (admin, comercial).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('casos-logos', 'casos-logos', true, 1048576, array['image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

notify pgrst, 'reload schema';
