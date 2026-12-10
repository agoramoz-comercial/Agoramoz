-- ============================================================================
-- 0040 — Made In Mindset, Fase 4: espiritualidade (privada) e Life Partner
-- ============================================================================
-- Espiritualidade: preferências e diário só do dono. Nunca partilhados, nunca
-- comparados (regra da especificação: a fé não é competição).
--
-- Life Partner: uma parceria entre duas contas, por código de convite que a
-- pessoa entrega por fora (não enviamos e-mails a quem não tem conta). O código
-- só existe em claro uma vez; a base guarda o sha256. O parceiro vê apenas os
-- objetivos marcados `partilhado`, com contagens de tarefas, através de uma
-- função que verifica a parceria activa. As tabelas da 0035 não mudam de
-- política: ninguém lê as linhas de outra pessoa directamente.
-- ============================================================================

-- ── Espiritualidade ─────────────────────────────────────────────────────────
create table if not exists public.matrix_espiritual (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  tradicao text check (tradicao in ('crista', 'islamica', 'judaica', 'hindu', 'budista', 'tradicional', 'outra', 'nenhuma', 'reservado')),
  horarios text[] not null default '{}' check (cardinality(horarios) <= 8),
  plano_leitura text check (char_length(plano_leitura) <= 300),
  actualizado_em timestamptz not null default now()
);

create or replace function public.matrix_horarios_validos(h text[])
returns boolean
language sql
immutable
set search_path = pg_catalog
as $$
  select coalesce(bool_and(x ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'), true) from unnest(h) x
$$;
alter table public.matrix_espiritual drop constraint if exists matrix_espiritual_horarios_formato;
alter table public.matrix_espiritual add constraint matrix_espiritual_horarios_formato check (public.matrix_horarios_validos(horarios));

create table if not exists public.matrix_diario_espiritual (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  dia date not null check (dia <= (now() at time zone 'utc')::date + 1),
  tipo text not null check (tipo in ('oracao', 'leitura', 'meditacao', 'gratidao', 'reflexao')),
  texto text check (char_length(texto) <= 2000),
  criado_em timestamptz not null default now()
);
create index if not exists matrix_diario_espiritual_dono on public.matrix_diario_espiritual (owner_id, dia desc);

-- ── Objetivos partilháveis ─────────────────────────────────────────────────
alter table public.matrix_objetivos add column if not exists partilhado boolean not null default false;

-- ── Parcerias ──────────────────────────────────────────────────────────────
create table if not exists public.matrix_parcerias (
  id uuid primary key default gen_random_uuid(),
  a uuid not null references auth.users(id) on delete cascade,
  b uuid references auth.users(id) on delete cascade,
  codigo_hash text not null unique,
  estado text not null default 'pendente' check (estado in ('pendente', 'ativa', 'terminada')),
  expira_em timestamptz not null default now() + interval '7 days',
  criado_em timestamptz not null default now(),
  aceite_em timestamptz,
  check (b is null or b <> a),
  check ((estado = 'ativa') = (b is not null and aceite_em is not null) or estado = 'terminada')
);
create index if not exists matrix_parcerias_a on public.matrix_parcerias (a) where estado <> 'terminada';
create index if not exists matrix_parcerias_b on public.matrix_parcerias (b) where estado <> 'terminada';

alter table public.matrix_parcerias enable row level security;
alter table public.matrix_parcerias force row level security;
revoke all on public.matrix_parcerias from public, anon, authenticated;
-- Só leitura das suas parcerias; escrever é só pelas funções abaixo.
grant select (id, a, b, estado, expira_em, criado_em, aceite_em) on public.matrix_parcerias to authenticated;
drop policy if exists matrix_parcerias_membros on public.matrix_parcerias;
create policy matrix_parcerias_membros on public.matrix_parcerias for select to authenticated
  using ((select auth.uid()) in (a, b));

-- O parceiro activo de uma pessoa, ou null.
create or replace function public.matrix_parceiro_de(uid uuid)
returns uuid
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select case when p.a = uid then p.b else p.a end
  from public.matrix_parcerias p
  where p.estado = 'ativa' and uid in (p.a, p.b)
  limit 1
$$;

create or replace function public.matrix_criar_convite()
returns text
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  uid uuid := auth.uid();
  codigo text;
begin
  if uid is null then raise exception 'sem sessão' using errcode = '42501'; end if;
  if public.matrix_parceiro_de(uid) is not null then
    raise exception 'já tem uma parceria activa' using errcode = '23505';
  end if;
  -- Um convite pendente de cada vez: o novo substitui o anterior.
  update public.matrix_parcerias set estado = 'terminada' where a = uid and estado = 'pendente';
  codigo := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  insert into public.matrix_parcerias (a, codigo_hash) values (uid, encode(sha256(convert_to(codigo, 'UTF8')), 'hex'));
  return codigo;
end;
$$;

create or replace function public.matrix_aceitar_convite(codigo text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  uid uuid := auth.uid();
  linha public.matrix_parcerias;
begin
  if uid is null then raise exception 'sem sessão' using errcode = '42501'; end if;
  if public.matrix_parceiro_de(uid) is not null then return false; end if;
  select * into linha from public.matrix_parcerias
   where codigo_hash = encode(sha256(convert_to(upper(trim(codigo)), 'UTF8')), 'hex')
     and estado = 'pendente' and expira_em > now()
   for update;
  if not found or linha.a = uid or public.matrix_parceiro_de(linha.a) is not null then return false; end if;
  update public.matrix_parcerias set b = uid, estado = 'ativa', aceite_em = now() where id = linha.id;
  -- Quem aceita deixa de ter convites pendentes seus.
  update public.matrix_parcerias set estado = 'terminada' where a = uid and estado = 'pendente';
  return true;
end;
$$;

create or replace function public.matrix_terminar_parceria()
returns void
language sql
security definer
set search_path = public, pg_catalog
as $$
  update public.matrix_parcerias set estado = 'terminada'
   where (select auth.uid()) in (a, b) and estado in ('pendente', 'ativa')
$$;

-- Nome do parceiro activo (só o nome escolhido na conta), e desde quando.
create or replace function public.matrix_parceiro()
returns table (nome text, desde timestamptz)
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select coalesce(nullif(trim(u.raw_user_meta_data->>'nome'), ''), 'Parceiro'), p.aceite_em
  from public.matrix_parcerias p
  join auth.users u on u.id = case when p.a = auth.uid() then p.b else p.a end
  where p.estado = 'ativa' and auth.uid() in (p.a, p.b)
  limit 1
$$;

-- Objetivos que o parceiro activo marcou como partilhados, com contagens.
create or replace function public.matrix_objetivos_partilhados()
returns table (id uuid, titulo text, categoria text, criterio text, estado text, data_alvo date, total bigint, feitas bigint)
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select o.id, o.titulo, o.categoria, o.criterio, o.estado, o.data_alvo,
         count(t.id), count(t.id) filter (where t.feita_em is not null)
  from public.matrix_objetivos o
  left join public.matrix_tarefas t on t.objetivo_id = o.id and t.owner_id = o.owner_id
  where o.partilhado
    and o.owner_id = public.matrix_parceiro_de(auth.uid())
  group by o.id
  order by o.prioridade, o.criado_em
$$;

revoke all on function public.matrix_parceiro_de(uuid) from public, anon, authenticated;
revoke all on function public.matrix_criar_convite() from public, anon;
revoke all on function public.matrix_aceitar_convite(text) from public, anon;
revoke all on function public.matrix_terminar_parceria() from public, anon;
revoke all on function public.matrix_parceiro() from public, anon;
revoke all on function public.matrix_objetivos_partilhados() from public, anon;
grant execute on function public.matrix_criar_convite() to authenticated;
grant execute on function public.matrix_aceitar_convite(text) to authenticated;
grant execute on function public.matrix_terminar_parceria() to authenticated;
grant execute on function public.matrix_parceiro() to authenticated;
grant execute on function public.matrix_objetivos_partilhados() to authenticated;
revoke all on function public.matrix_horarios_validos(text[]) from public, anon;
grant execute on function public.matrix_horarios_validos(text[]) to authenticated;

-- ── RLS e limites das tabelas privadas ─────────────────────────────────────
drop trigger if exists matrix_espiritual_tocar on public.matrix_espiritual;
create trigger matrix_espiritual_tocar before update on public.matrix_espiritual
  for each row execute function public.matrix_tocar();

do $$
declare
  t text;
begin
  foreach t in array array['matrix_espiritual', 'matrix_diario_espiritual'] loop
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
drop trigger if exists matrix_diario_espiritual_limite on public.matrix_diario_espiritual;
create trigger matrix_diario_espiritual_limite before insert on public.matrix_diario_espiritual
  for each row execute function public.matrix_limite('20000');
