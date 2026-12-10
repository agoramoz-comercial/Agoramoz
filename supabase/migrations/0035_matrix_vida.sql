-- ============================================================================
-- 0035 — Made In Mindset, Fase 1: objetivos, tarefas e hábitos de cada pessoa
-- ============================================================================
-- Contas públicas (qualquer pessoa cria a sua em /matrix/criar-conta). Por isso:
--
-- * Cada linha tem dono (`owner_id`) e a RLS só deixa o dono ver e mexer. A
--   equipa AGORAMOZ (is_staff) NÃO vê estes dados: são a vida privada de quem
--   usa a aplicação, não dados comerciais.
-- * `anon` não tem acesso nenhum. `authenticated` só passa pela RLS.
-- * Uma tarefa ou hábito só se liga a um objetivo do MESMO dono: chave
--   estrangeira composta (objetivo_id, owner_id).
-- * Limites por pessoa (triggers) para que uma conta não encha a base.
-- * Apagar a conta (auth.users) apaga tudo em cascata.
--
-- Idempotente onde o Postgres o permite; pode correr de novo sem efeito.
-- ============================================================================

create table if not exists public.matrix_objetivos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titulo text not null check (char_length(trim(titulo)) between 1 and 140),
  descricao text check (char_length(descricao) <= 1000),
  categoria text not null default 'outro' check (categoria in (
    'financas', 'intelecto', 'carreira', 'educacao', 'relacoes', 'espiritualidade',
    'disciplina', 'tempo', 'saude', 'satisfacao', 'outro')),
  -- Como se sabe que está cumprido (ex.: «saldo da conta poupança >= 100 000 MZN»).
  criterio text check (char_length(criterio) <= 300),
  prioridade smallint not null default 2 check (prioridade between 1 and 3),
  data_alvo date,
  estado text not null default 'ACTIVE' check (estado in (
    'DRAFT', 'ACTIVE', 'PAUSED', 'BLOCKED', 'UNDER_REVIEW', 'VERIFIED', 'CANCELLED')),
  criado_em timestamptz not null default now(),
  actualizado_em timestamptz not null default now(),
  unique (id, owner_id)
);
create index if not exists matrix_objetivos_dono on public.matrix_objetivos (owner_id, criado_em desc);

create table if not exists public.matrix_tarefas (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  objetivo_id uuid,
  titulo text not null check (char_length(trim(titulo)) between 1 and 200),
  data date,
  feita_em timestamptz,
  criado_em timestamptz not null default now(),
  foreign key (objetivo_id, owner_id) references public.matrix_objetivos (id, owner_id)
    on delete set null (objetivo_id)
);
create index if not exists matrix_tarefas_dono on public.matrix_tarefas (owner_id, feita_em, data);
create index if not exists matrix_tarefas_objetivo on public.matrix_tarefas (objetivo_id);

create table if not exists public.matrix_habitos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  objetivo_id uuid,
  nome text not null check (char_length(trim(nome)) between 1 and 120),
  motivo text check (char_length(motivo) <= 300),
  gatilho text check (char_length(gatilho) <= 200),
  -- Quantas vezes por semana (7 = todos os dias).
  vezes_semana smallint not null default 7 check (vezes_semana between 1 and 7),
  activo boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (objetivo_id, owner_id) references public.matrix_objetivos (id, owner_id)
    on delete set null (objetivo_id)
);
create index if not exists matrix_habitos_dono on public.matrix_habitos (owner_id, activo);
create index if not exists matrix_habitos_objetivo on public.matrix_habitos (objetivo_id);

create table if not exists public.matrix_habitos_registos (
  habito_id uuid not null,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  dia date not null,
  criado_em timestamptz not null default now(),
  primary key (habito_id, dia),
  foreign key (habito_id, owner_id) references public.matrix_habitos (id, owner_id) on delete cascade,
  -- Não se marca o futuro, nem um passado que já não aparece no painel.
  check (dia <= (now() at time zone 'utc')::date + 1)
);
create index if not exists matrix_habitos_registos_dono on public.matrix_habitos_registos (owner_id, dia desc);

-- actualizado_em dos objetivos (a função set_updated_at é da 0001, mas escreve
-- `updated_at`; aqui a coluna tem nome português).
create or replace function public.matrix_tocar()
returns trigger
language plpgsql
set search_path = public, pg_catalog
as $$
begin
  new.actualizado_em := now();
  return new;
end;
$$;
drop trigger if exists matrix_objetivos_tocar on public.matrix_objetivos;
create trigger matrix_objetivos_tocar before update on public.matrix_objetivos
  for each row execute function public.matrix_tocar();

-- O dono nunca muda: impede passar uma linha para outra conta.
create or replace function public.matrix_dono_fixo()
returns trigger
language plpgsql
set search_path = public, pg_catalog
as $$
begin
  if new.owner_id is distinct from old.owner_id then
    raise exception 'owner_id não pode mudar' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Limites por pessoa. `security definer` para contar todas as linhas do dono
-- sem depender da RLS de quem insere (é sempre o próprio, mas fica explícito).
create or replace function public.matrix_limite()
returns trigger
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  limite integer := tg_argv[0]::integer;
  total integer;
begin
  execute format('select count(*) from public.%I where owner_id = $1', tg_table_name)
    into total using new.owner_id;
  if total >= limite then
    raise exception 'limite de % atingido em %', limite, tg_table_name using errcode = '54000';
  end if;
  return new;
end;
$$;
revoke all on function public.matrix_limite() from public, anon, authenticated;
revoke all on function public.matrix_tocar() from public, anon, authenticated;
revoke all on function public.matrix_dono_fixo() from public, anon, authenticated;

do $$
declare
  t text;
  lim integer;
begin
  for t, lim in select * from (values
    ('matrix_objetivos', 200), ('matrix_tarefas', 5000),
    ('matrix_habitos', 100), ('matrix_habitos_registos', 50000)) v(t, lim)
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
