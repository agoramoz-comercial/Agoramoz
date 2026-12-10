-- ============================================================================
-- 0036 — Made In Mindset, Fase 1 (fecho): autoavaliação na conta e revisão semanal
-- ============================================================================
-- Mesmas regras da 0035: cada linha tem dono, só o dono vê e mexe (RLS forçada),
-- `anon` sem acesso, a equipa AGORAMOZ não vê, limites por pessoa, e apagar a
-- conta apaga tudo em cascata. Depende da 0035 (funções matrix_limite e
-- matrix_dono_fixo).
--
-- Idempotente onde o Postgres o permite.
-- ============================================================================

-- As 10 dimensões do Life Discovery Engine (content/matrix.ts, DIMENSOES).
create or replace function public.matrix_dimensoes()
returns text[]
language sql
immutable
set search_path = pg_catalog
as $$
  select array['financas', 'intelecto', 'carreira', 'educacao', 'relacoes',
               'espiritualidade', 'disciplina', 'tempo', 'saude', 'satisfacao']::text[]
$$;

-- Notas válidas: objecto com só dimensões conhecidas e inteiros de 1 a 10.
create or replace function public.matrix_notas_validas(notas jsonb)
returns boolean
language sql
immutable
set search_path = pg_catalog
as $$
  select jsonb_typeof(notas) = 'object'
    and not exists (
      select 1 from jsonb_each(notas) e
      where e.key <> all (public.matrix_dimensoes())
         or case when jsonb_typeof(e.value) = 'number'
                 then (e.value)::numeric not in (1, 2, 3, 4, 5, 6, 7, 8, 9, 10)
                 else true end
    )
$$;

-- Uma linha por avaliação: guarda-se o histórico para ver a evolução.
create table if not exists public.matrix_avaliacoes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  notas jsonb not null check (public.matrix_notas_validas(notas)),
  prioridades text[] not null default '{}' check (
    cardinality(prioridades) <= 3 and prioridades <@ public.matrix_dimensoes()),
  criado_em timestamptz not null default now()
);
create index if not exists matrix_avaliacoes_dono on public.matrix_avaliacoes (owner_id, criado_em desc);

-- Uma revisão por semana (segunda-feira no fuso da pessoa). Os números da semana
-- ficam gravados no momento da revisão, para o histórico não mudar depois.
create table if not exists public.matrix_revisoes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  semana date not null check (extract(isodow from semana) = 1),
  correu_bem text check (char_length(correu_bem) <= 1000),
  travou text check (char_length(travou) <= 1000),
  aprendi text check (char_length(aprendi) <= 1000),
  foco text check (char_length(foco) <= 300),
  tarefas_feitas integer not null default 0 check (tarefas_feitas >= 0),
  habitos_feitos integer not null default 0 check (habitos_feitos >= 0),
  habitos_meta integer not null default 0 check (habitos_meta >= 0),
  criado_em timestamptz not null default now(),
  actualizado_em timestamptz not null default now(),
  unique (owner_id, semana)
);
create index if not exists matrix_revisoes_dono on public.matrix_revisoes (owner_id, semana desc);

drop trigger if exists matrix_revisoes_tocar on public.matrix_revisoes;
create trigger matrix_revisoes_tocar before update on public.matrix_revisoes
  for each row execute function public.matrix_tocar();

revoke all on function public.matrix_dimensoes() from public, anon;
revoke all on function public.matrix_notas_validas(jsonb) from public, anon;
grant execute on function public.matrix_dimensoes() to authenticated;
grant execute on function public.matrix_notas_validas(jsonb) to authenticated;

do $$
declare
  t text;
  lim integer;
begin
  for t, lim in select * from (values
    ('matrix_avaliacoes', 500), ('matrix_revisoes', 1000)) v(t, lim)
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
