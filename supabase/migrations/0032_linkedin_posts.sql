-- LNK-01 — Publicações LinkedIn: rascunho (IA ou manual) → aprovação humana → o n8n publica.
-- Perfil pessoal: só o dono cria, edita e aprova. Página da empresa: a equipa propõe, o admin aprova.
create table if not exists public.linkedin_posts (
  id uuid primary key default gen_random_uuid(),
  perfil text not null check (perfil in ('pessoal', 'empresa')),
  autor_id uuid not null references auth.users(id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 3000),
  estado text not null default 'rascunho' check (estado in ('rascunho', 'aprovado', 'publicado', 'falhou', 'recusado')),
  agendado_para timestamptz,
  origem text not null default 'manual' check (origem in ('ia', 'manual')),
  fonte text check (char_length(fonte) <= 300),
  publicado_em timestamptz,
  linkedin_urn text check (char_length(linkedin_urn) <= 200),
  erro text check (char_length(erro) <= 500),
  aprovado_por uuid references auth.users(id),
  criado_em timestamptz not null default now(),
  actualizado_em timestamptz not null default now()
);
create index if not exists linkedin_posts_fila on public.linkedin_posts (estado, perfil, autor_id, agendado_para);
alter table public.linkedin_posts enable row level security;
drop policy if exists linkedin_posts_ler on public.linkedin_posts;
-- Cada pessoa vê os seus e os da empresa; o admin vê tudo. Escritas só pelo servidor.
create policy linkedin_posts_ler on public.linkedin_posts for select
  using (public.is_staff() and (perfil = 'empresa' or autor_id = auth.uid() or public.is_admin()));
