-- ============================================================================
-- 0039 — Made In Mindset, Fase 3 (Learning): materiais, sessões e flashcards
-- ============================================================================
-- Biblioteca pessoal de estudo, registo de sessões e cartões com repetição
-- espaçada (SM-2, calculada no servidor). Mesmas regras da 0035: dono fixo,
-- RLS só do dono, limites, cascata ao apagar a conta.
-- ============================================================================

create table if not exists public.matrix_materiais (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titulo text not null check (char_length(trim(titulo)) between 1 and 160),
  tipo text not null check (tipo in ('livro', 'curso', 'artigo', 'video', 'documento', 'idioma', 'outro')),
  fonte text check (char_length(fonte) <= 160),
  url text check (url is null or (url ~ '^https://' and char_length(url) <= 500)),
  unidade text not null default 'capitulos' check (unidade in ('capitulos', 'paginas', 'licoes', 'minutos')),
  total integer not null check (total between 1 and 100000),
  feito integer not null default 0 check (feito >= 0),
  data_alvo date,
  estado text not null default 'a_estudar' check (estado in ('por_comecar', 'a_estudar', 'concluido', 'pausado')),
  notas text check (char_length(notas) <= 4000),
  criado_em timestamptz not null default now(),
  actualizado_em timestamptz not null default now(),
  unique (id, owner_id),
  check (feito <= total)
);
create index if not exists matrix_materiais_dono on public.matrix_materiais (owner_id, estado);

create table if not exists public.matrix_sessoes_estudo (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  material_id uuid not null,
  dia date not null check (dia <= (now() at time zone 'utc')::date + 1),
  unidades integer not null default 0 check (unidades between 0 and 10000),
  minutos integer not null default 0 check (minutos between 0 and 1440),
  nota text check (char_length(nota) <= 500),
  criado_em timestamptz not null default now(),
  foreign key (material_id, owner_id) references public.matrix_materiais (id, owner_id) on delete cascade,
  check (unidades > 0 or minutos > 0)
);
create index if not exists matrix_sessoes_estudo_dono on public.matrix_sessoes_estudo (owner_id, dia desc);

create table if not exists public.matrix_cartoes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  material_id uuid,
  frente text not null check (char_length(trim(frente)) between 1 and 500),
  verso text not null check (char_length(trim(verso)) between 1 and 1000),
  repeticoes integer not null default 0 check (repeticoes >= 0),
  intervalo integer not null default 0 check (intervalo between 0 and 36500),
  facilidade integer not null default 250 check (facilidade between 130 and 500), -- SM-2 × 100
  proxima date not null default (now() at time zone 'utc')::date,
  ultima_revisao timestamptz,
  criado_em timestamptz not null default now(),
  foreign key (material_id, owner_id) references public.matrix_materiais (id, owner_id) on delete set null (material_id)
);
create index if not exists matrix_cartoes_dono on public.matrix_cartoes (owner_id, proxima);

drop trigger if exists matrix_materiais_tocar on public.matrix_materiais;
create trigger matrix_materiais_tocar before update on public.matrix_materiais
  for each row execute function public.matrix_tocar();

do $$
declare
  t text;
  lim integer;
begin
  for t, lim in select * from (values
    ('matrix_materiais', 300), ('matrix_sessoes_estudo', 20000), ('matrix_cartoes', 10000)) v(t, lim)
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
