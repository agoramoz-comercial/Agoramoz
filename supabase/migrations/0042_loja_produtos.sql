-- 0042 — Loja: preços e ficheiros geridos no painel admin.
--
-- O catálogo (content/loja/catalogo.ts) continua a ter os textos e o preço
-- base. Esta tabela sobrepõe-se ao que a equipa muda em /admin/loja:
--   preco_cents       → preço em vigor (USD, cêntimos)
--   preco_confirmado  → liga o botão de compra
--   ficheiros         → [{ path, nome, bytes }] no bucket privado
--
-- Segurança: RLS ligado e sem acesso para anon/authenticated; só o servidor
-- (service role) lê e escreve, depois de confirmar a sessão da equipa.

create table if not exists public.loja_produtos (
  produto_id text primary key check (produto_id ~ '^[a-z0-9-]{2,60}$'),
  preco_cents integer not null check (preco_cents between 100 and 10000000),
  preco_confirmado boolean not null default false,
  ficheiros jsonb not null default '[]'::jsonb check (jsonb_typeof(ficheiros) = 'array'),
  updated_at timestamptz not null default now(),
  updated_by text
);

alter table public.loja_produtos enable row level security;
revoke all on public.loja_produtos from anon, authenticated;

-- Bucket privado para as skills (limite de 50 MB por ficheiro).
insert into storage.buckets (id, name, public, file_size_limit)
values ('skills-entrega', 'skills-entrega', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;
