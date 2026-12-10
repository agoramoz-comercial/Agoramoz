-- ============================================================================
-- 0038 — Made In Mindset, Fase 2 (Wealth Foundation): finanças pessoais manuais
-- ============================================================================
-- Tudo introduzido pela pessoa: não há ligação a bancos, nem saldos fictícios.
-- Valores em cêntimos inteiros (bigint), sempre com a moeda da conta: nunca se
-- somam moedas diferentes nem se inventa câmbio. Mesmas regras da 0035: dono
-- fixo, RLS só do dono (a equipa não vê), limites, cascata ao apagar a conta.
-- ============================================================================

create table if not exists public.matrix_contas_fin (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (char_length(trim(nome)) between 1 and 80),
  tipo text not null check (tipo in ('dinheiro', 'banco', 'poupanca', 'mobile', 'investimento', 'bem', 'divida', 'outro')),
  -- ativo: saldo = inicial + receitas - despesas. passivo: o valor em dívida, actualizado à mão.
  natureza text not null check (natureza in ('ativo', 'passivo')),
  moeda text not null check (moeda ~ '^[A-Z]{3}$'),
  saldo_inicial_cent bigint not null default 0 check (abs(saldo_inicial_cent) < 1000000000000000),
  arquivada boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (id, owner_id),
  check ((tipo = 'divida') = (natureza = 'passivo'))
);
create index if not exists matrix_contas_fin_dono on public.matrix_contas_fin (owner_id);

create table if not exists public.matrix_movimentos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  conta_id uuid not null,
  data date not null,
  tipo text not null check (tipo in ('receita', 'despesa')),
  valor_cent bigint not null check (valor_cent > 0 and valor_cent < 1000000000000000),
  categoria text not null check (categoria in (
    'salario', 'negocio', 'casa', 'alimentacao', 'transporte', 'saude', 'educacao',
    'lazer', 'familia', 'dividas', 'poupanca', 'outro')),
  descricao text check (char_length(descricao) <= 200),
  criado_em timestamptz not null default now(),
  foreign key (conta_id, owner_id) references public.matrix_contas_fin (id, owner_id) on delete cascade
);
create index if not exists matrix_movimentos_dono on public.matrix_movimentos (owner_id, data desc);
create index if not exists matrix_movimentos_conta on public.matrix_movimentos (conta_id);

-- Só contas de activo recebem movimentos (a dívida actualiza-se à mão).
create or replace function public.matrix_movimento_em_ativo()
returns trigger
language plpgsql
set search_path = public, pg_catalog
as $$
begin
  if not exists (select 1 from public.matrix_contas_fin c where c.id = new.conta_id and c.natureza = 'ativo') then
    raise exception 'movimentos só em contas de activo' using errcode = '23514';
  end if;
  return new;
end;
$$;
drop trigger if exists matrix_movimentos_ativo on public.matrix_movimentos;
create trigger matrix_movimentos_ativo before insert or update on public.matrix_movimentos
  for each row execute function public.matrix_movimento_em_ativo();

-- Orçamento mensal por categoria de despesa, numa moeda.
create table if not exists public.matrix_orcamentos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  categoria text not null check (categoria in (
    'casa', 'alimentacao', 'transporte', 'saude', 'educacao', 'lazer', 'familia', 'dividas', 'poupanca', 'outro')),
  moeda text not null check (moeda ~ '^[A-Z]{3}$'),
  limite_cent bigint not null check (limite_cent > 0 and limite_cent < 1000000000000000),
  criado_em timestamptz not null default now(),
  unique (owner_id, categoria, moeda)
);

-- Metas financeiras: o progresso vem do saldo de uma conta ligada (contado),
-- ou de um valor que a pessoa actualiza (declarado). A interface diz qual.
create table if not exists public.matrix_metas_fin (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titulo text not null check (char_length(trim(titulo)) between 1 and 120),
  moeda text not null check (moeda ~ '^[A-Z]{3}$'),
  alvo_cent bigint not null check (alvo_cent > 0 and alvo_cent < 1000000000000000),
  actual_cent bigint not null default 0 check (actual_cent >= 0 and actual_cent < 1000000000000000),
  conta_id uuid,
  data_alvo date,
  criado_em timestamptz not null default now(),
  foreign key (conta_id, owner_id) references public.matrix_contas_fin (id, owner_id) on delete set null (conta_id)
);

revoke all on function public.matrix_movimento_em_ativo() from public, anon, authenticated;

do $$
declare
  t text;
  lim integer;
begin
  for t, lim in select * from (values
    ('matrix_contas_fin', 50), ('matrix_movimentos', 50000),
    ('matrix_orcamentos', 100), ('matrix_metas_fin', 50)) v(t, lim)
  loop
    execute format('drop trigger if exists %I on public.%I', t || '_limite', t);
    execute format('create trigger %I before insert on public.%I for each row execute function public.matrix_limite(%L)',
      t || '_limite', t, lim);
    execute format('drop trigger if exists %I on public.%I', t || '_dono', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.matrix_dono_fixo()',
      t || '_dono', t);

    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_dono', t);
    execute format(
      'create policy %I on public.%I for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))',
      t || '_dono', t);
  end loop;
end;
$$;
