-- OMX-DB — ZABATAINA OMEGA X, Fase 1 («Modo avançado» do admin).
-- Uma só organização por agora (AGORAMOZ), mas todas as tabelas levam
-- organization_id para a multi-organização não obrigar a refazer nada.
-- Leitura: equipa (is_staff). Escrita: só por funções security definer, só
-- administradores, sempre com uma linha em audit_log. Segredos nunca aqui.

create table if not exists public.omega_organizacoes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  nome text not null,
  criado_em timestamptz not null default now()
);
insert into public.omega_organizacoes (slug, nome) values ('agoramoz', 'AGORAMOZ') on conflict (slug) do nothing;

create table if not exists public.omega_membros (
  organization_id uuid not null references public.omega_organizacoes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  papel text not null default 'admin' check (papel in ('owner', 'admin', 'operador', 'leitura')),
  criado_em timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create or replace function public.omega_org_padrao()
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public
as $$ select id from public.omega_organizacoes where slug = 'agoramoz' $$;

-- OMX-AG — Registo dos 36 agentes (o contrato completo vive em `contrato`).
create table if not exists public.omega_agentes (
  organization_id uuid not null references public.omega_organizacoes(id) on delete cascade,
  id text not null check (id ~ '^OX-[0-9]{2}$'),
  nome text not null,
  departamento text not null,
  objectivo text not null,
  agente_base text check (agente_base is null or agente_base ~ '^AG-[0-9]{2}$'),
  estado_impl text not null check (estado_impl in ('IMPLEMENTED', 'TESTED', 'VERIFIED', 'BLOCKED', 'PENDING')),
  contrato jsonb not null,
  versao text not null,
  activo boolean not null default true,
  actualizado_em timestamptz not null default now(),
  primary key (organization_id, id)
);

-- OMX-EX — Execuções (máquina de estados espelhada em lib/omega/execucao.ts).
create table if not exists public.omega_execucoes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.omega_organizacoes(id) on delete cascade,
  agente text not null check (agente ~ '^OX-[0-9]{2}$'),
  pai uuid references public.omega_execucoes(id) on delete set null,
  objectivo text not null check (char_length(objectivo) between 5 and 2000),
  estado text not null default 'CREATED' check (estado in (
    'CREATED', 'VALIDATED', 'QUEUED', 'RUNNING', 'WAITING_FOR_DEPENDENCY',
    'WAITING_FOR_APPROVAL', 'SUCCEEDED', 'FAILED', 'BLOCKED', 'CANCELLED')),
  entrada jsonb not null default '{}'::jsonb,
  saida jsonb,
  tool_calls jsonb not null default '[]'::jsonb,
  tentativas int not null default 0 check (tentativas >= 0),
  max_tentativas int not null default 3 check (max_tentativas between 1 and 10),
  proxima_tentativa_em timestamptz,
  erro text,
  verificacao text,
  modelo text,
  uso jsonb,
  custo numeric(12, 6),
  idempotency_key text not null unique check (char_length(idempotency_key) between 16 and 128),
  criado_por uuid references auth.users(id) on delete set null default auth.uid(),
  criado_em timestamptz not null default now(),
  iniciado_em timestamptz,
  terminado_em timestamptz
);
create index if not exists omega_execucoes_recentes on public.omega_execucoes (organization_id, criado_em desc);
create index if not exists omega_execucoes_estado on public.omega_execucoes (organization_id, estado);

-- OMX-AP — Aprovações humanas (§15). Mudar os parâmetros muda o hash e anula a aprovação.
create table if not exists public.omega_aprovacoes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.omega_organizacoes(id) on delete cascade,
  execucao_id uuid references public.omega_execucoes(id) on delete cascade,
  categoria text not null check (categoria in (
    'EXTERNAL_COMMUNICATION', 'FINANCIAL_COMMITMENT', 'LEGAL_COMMITMENT', 'SENSITIVE_DATA_ACCESS',
    'CAMPAIGN_EXECUTION', 'PRODUCTION_CHANGE', 'DESTRUCTIVE_ACTION')),
  titulo text not null check (char_length(titulo) between 3 and 200),
  parametros jsonb not null default '{}'::jsonb,
  parametros_hash text not null,
  estado text not null default 'PENDENTE' check (estado in ('PENDENTE', 'APROVADA', 'RECUSADA', 'EXPIRADA')),
  expira_em timestamptz not null,
  pedido_por uuid references auth.users(id) on delete set null default auth.uid(),
  decidido_por uuid references auth.users(id) on delete set null,
  decidido_em timestamptz,
  motivo text,
  criado_em timestamptz not null default now()
);
create index if not exists omega_aprovacoes_pendentes on public.omega_aprovacoes (organization_id, criado_em desc) where estado = 'PENDENTE';

create table if not exists public.omega_aprovacao_eventos (
  id bigserial primary key,
  aprovacao_id uuid not null references public.omega_aprovacoes(id) on delete cascade,
  evento text not null,
  actor uuid default auth.uid(),
  nota text,
  em timestamptz not null default now()
);

-- OMX-INT — Estado das integrações. Só estado e diagnóstico: nunca credenciais.
create table if not exists public.omega_integracoes (
  organization_id uuid not null references public.omega_organizacoes(id) on delete cascade,
  id text not null check (id ~ '^[a-z0-9_]{2,30}$'),
  estado text not null check (estado in ('AVAILABLE', 'PERMISSION_REQUIRED', 'NOT_CONFIGURED', 'BLOCKED', 'ERROR')),
  diagnostico text not null default '',
  verificado_em timestamptz not null default now(),
  primary key (organization_id, id)
);

-- OMX-REG — Registo de implementação (§2), com o passo humano e o prompt a colar.
create table if not exists public.omega_registo (
  organization_id uuid not null references public.omega_organizacoes(id) on delete cascade,
  task_id text not null check (task_id ~ '^OMX-[0-9]{3}$'),
  titulo text not null,
  estado text not null check (estado in ('IMPLEMENTED', 'TESTED', 'VERIFIED', 'BLOCKED', 'PENDING')),
  dados jsonb not null,
  actualizado_em timestamptz not null default now(),
  primary key (organization_id, task_id)
);

do $$
declare t text;
begin
  foreach t in array array['omega_organizacoes', 'omega_membros', 'omega_agentes', 'omega_execucoes',
                           'omega_aprovacoes', 'omega_aprovacao_eventos', 'omega_integracoes', 'omega_registo']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_ler', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_staff())', t || '_ler', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

-- Transições permitidas (igual a TRANSICOES em lib/omega/execucao.ts).
create or replace function public.omega_transicao_valida(p_de text, p_para text)
returns boolean
language sql
immutable
set search_path = pg_catalog, public
as $$
  select (p_de, p_para) in (
    ('CREATED', 'VALIDATED'), ('CREATED', 'BLOCKED'), ('CREATED', 'CANCELLED'),
    ('VALIDATED', 'QUEUED'), ('VALIDATED', 'WAITING_FOR_APPROVAL'), ('VALIDATED', 'CANCELLED'),
    ('QUEUED', 'RUNNING'), ('QUEUED', 'WAITING_FOR_DEPENDENCY'), ('QUEUED', 'CANCELLED'),
    ('WAITING_FOR_DEPENDENCY', 'QUEUED'), ('WAITING_FOR_DEPENDENCY', 'CANCELLED'),
    ('WAITING_FOR_APPROVAL', 'QUEUED'), ('WAITING_FOR_APPROVAL', 'CANCELLED'),
    ('RUNNING', 'SUCCEEDED'), ('RUNNING', 'FAILED'), ('RUNNING', 'WAITING_FOR_APPROVAL'), ('RUNNING', 'BLOCKED'), ('RUNNING', 'QUEUED'),
    ('FAILED', 'QUEUED'), ('FAILED', 'CANCELLED'),
    ('BLOCKED', 'QUEUED'), ('BLOCKED', 'CANCELLED')
  )
$$;

create or replace function public.omega_sincronizar_agentes(p_agentes jsonb)
returns int
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_org uuid := public.omega_org_padrao();
  v_n int;
begin
  perform public.exigir_papel(array['admin']::public.user_role[]);
  if jsonb_typeof(p_agentes) <> 'array' or jsonb_array_length(p_agentes) > 100 then
    raise exception 'lista de agentes inválida' using errcode = '22023';
  end if;
  insert into public.omega_agentes (organization_id, id, nome, departamento, objectivo, agente_base, estado_impl, contrato, versao)
  select v_org, a->>'id', a->>'nome', a->>'departamento', a->>'objectivo', nullif(a->>'agente_base', ''), a->>'estado_impl', a->'contrato', a->>'versao'
  from jsonb_array_elements(p_agentes) a
  on conflict (organization_id, id) do update set
    nome = excluded.nome, departamento = excluded.departamento, objectivo = excluded.objectivo,
    agente_base = excluded.agente_base, estado_impl = excluded.estado_impl, contrato = excluded.contrato,
    versao = excluded.versao, actualizado_em = now();
  get diagnostics v_n = row_count;
  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after)
  values (auth.uid(), 'user', 'omega.sincronizar_agentes', 'omega_agentes', v_org::text, jsonb_build_object('n', v_n));
  return v_n;
end;
$$;

create or replace function public.omega_criar_execucao(p_agente text, p_objectivo text, p_entrada jsonb, p_idempotency_key text, p_pai uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_org uuid := public.omega_org_padrao();
  v_id uuid;
  v_estado text;
begin
  perform public.exigir_papel(array['admin']::public.user_role[]);
  -- Idempotência: a mesma chave devolve a mesma execução, sem criar outra.
  select id into v_id from public.omega_execucoes where idempotency_key = p_idempotency_key;
  if v_id is not null then return v_id; end if;
  select case when estado_impl in ('BLOCKED', 'PENDING') then 'BLOCKED' else 'VALIDATED' end into v_estado
  from public.omega_agentes where organization_id = v_org and id = p_agente and activo;
  if v_estado is null then
    raise exception 'agente desconhecido ou inactivo — sincronize o registo de agentes' using errcode = 'P0002';
  end if;
  -- Concorrência: no máximo 20 execuções a correr ou em fila por organização.
  if (select count(*) from public.omega_execucoes where organization_id = v_org and estado in ('QUEUED', 'RUNNING')) >= 20 then
    raise exception 'demasiadas execuções em curso; espere que terminem' using errcode = 'P0001';
  end if;
  insert into public.omega_execucoes (organization_id, agente, objectivo, entrada, idempotency_key, pai, estado, erro)
  values (v_org, p_agente, trim(p_objectivo), coalesce(p_entrada, '{}'::jsonb), p_idempotency_key, p_pai, v_estado,
          case when v_estado = 'BLOCKED' then 'O agente ainda não tem execução implementada (estado PENDING/BLOCKED).' end)
  returning id into v_id;
  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after)
  values (auth.uid(), 'user', 'omega.criar_execucao', 'omega_execucao', v_id::text, jsonb_build_object('agente', p_agente, 'estado', v_estado));
  return v_id;
end;
$$;

create or replace function public.omega_transitar_execucao(p_id uuid, p_estado text, p_saida jsonb, p_erro text, p_modelo text, p_uso jsonb)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_de text;
  v_tent int;
  v_max int;
begin
  perform public.exigir_papel(array['admin']::public.user_role[]);
  select estado, tentativas, max_tentativas into v_de, v_tent, v_max from public.omega_execucoes where id = p_id for update;
  if v_de is null then raise exception 'execução não encontrada' using errcode = 'P0002'; end if;
  if not public.omega_transicao_valida(v_de, p_estado) then
    raise exception 'transição % → % não permitida', v_de, p_estado using errcode = '22023';
  end if;
  if p_estado = 'RUNNING' and v_tent >= v_max then
    raise exception 'limite de tentativas atingido' using errcode = '22023';
  end if;
  update public.omega_execucoes set
    estado = p_estado,
    tentativas = tentativas + case when p_estado = 'RUNNING' then 1 else 0 end,
    iniciado_em = case when p_estado = 'RUNNING' then coalesce(iniciado_em, now()) else iniciado_em end,
    terminado_em = case when p_estado in ('SUCCEEDED', 'FAILED', 'CANCELLED', 'BLOCKED') then now() else null end,
    proxima_tentativa_em = case when p_estado = 'FAILED' and tentativas < max_tentativas
      then now() + make_interval(secs => least(3600, 30 * power(2, greatest(tentativas - 1, 0)))) else null end,
    saida = coalesce(p_saida, saida),
    erro = case when p_estado in ('FAILED', 'BLOCKED') then left(p_erro, 1000) else null end,
    modelo = coalesce(p_modelo, modelo),
    uso = coalesce(p_uso, uso)
  where id = p_id;
  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, before, after)
  values (auth.uid(), 'user', 'omega.transitar_execucao', 'omega_execucao', p_id::text,
          jsonb_build_object('estado', v_de), jsonb_build_object('estado', p_estado));
end;
$$;

create or replace function public.omega_pedir_aprovacao(p_execucao uuid, p_categoria text, p_titulo text, p_parametros jsonb, p_horas int)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_id uuid;
begin
  perform public.exigir_papel(array['admin']::public.user_role[]);
  if p_horas is null or p_horas < 1 or p_horas > 720 then
    raise exception 'a validade tem de estar entre 1 e 720 horas' using errcode = '22023';
  end if;
  insert into public.omega_aprovacoes (organization_id, execucao_id, categoria, titulo, parametros, parametros_hash, expira_em)
  values (public.omega_org_padrao(), p_execucao, p_categoria, trim(p_titulo), coalesce(p_parametros, '{}'::jsonb),
          md5(coalesce(p_parametros, '{}'::jsonb)::text), now() + make_interval(hours => p_horas))
  returning id into v_id;
  insert into public.omega_aprovacao_eventos (aprovacao_id, evento) values (v_id, 'pedida');
  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after)
  values (auth.uid(), 'user', 'omega.pedir_aprovacao', 'omega_aprovacao', v_id::text, jsonb_build_object('categoria', p_categoria));
  return v_id;
end;
$$;

create or replace function public.omega_decidir_aprovacao(p_id uuid, p_decisao text, p_motivo text, p_hash text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  a public.omega_aprovacoes%rowtype;
begin
  perform public.exigir_papel(array['admin']::public.user_role[]);
  if p_decisao not in ('APROVADA', 'RECUSADA') then raise exception 'decisão inválida' using errcode = '22023'; end if;
  select * into a from public.omega_aprovacoes where id = p_id for update;
  if a.id is null then raise exception 'aprovação não encontrada' using errcode = 'P0002'; end if;
  if a.estado <> 'PENDENTE' then raise exception 'esta aprovação já foi decidida' using errcode = 'PT409'; end if;
  if a.expira_em < now() then
    update public.omega_aprovacoes set estado = 'EXPIRADA' where id = p_id;
    insert into public.omega_aprovacao_eventos (aprovacao_id, evento) values (p_id, 'expirada');
    raise exception 'a aprovação expirou; peça uma nova' using errcode = '22023';
  end if;
  -- O que se aprova é exactamente o que se viu: o hash tem de coincidir.
  if a.parametros_hash <> p_hash then
    raise exception 'os parâmetros mudaram desde que a página abriu; reveja antes de decidir' using errcode = 'PT409';
  end if;
  if p_decisao = 'RECUSADA' and char_length(coalesce(trim(p_motivo), '')) < 3 then
    raise exception 'escreva o motivo da recusa' using errcode = '22023';
  end if;
  update public.omega_aprovacoes set estado = p_decisao, decidido_por = auth.uid(), decidido_em = now(), motivo = nullif(trim(p_motivo), '')
  where id = p_id;
  insert into public.omega_aprovacao_eventos (aprovacao_id, evento, nota) values (p_id, lower(p_decisao), nullif(trim(p_motivo), ''));
  if a.execucao_id is not null then
    update public.omega_execucoes set
      estado = case when p_decisao = 'APROVADA' then 'QUEUED' else 'CANCELLED' end,
      terminado_em = case when p_decisao = 'APROVADA' then null else now() end
    where id = a.execucao_id and estado = 'WAITING_FOR_APPROVAL';
  end if;
  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after)
  values (auth.uid(), 'user', 'omega.decidir_aprovacao', 'omega_aprovacao', p_id::text, jsonb_build_object('decisao', p_decisao));
end;
$$;

create or replace function public.omega_registar_integracao(p_id text, p_estado text, p_diagnostico text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  perform public.exigir_papel(array['admin']::public.user_role[]);
  insert into public.omega_integracoes (organization_id, id, estado, diagnostico)
  values (public.omega_org_padrao(), p_id, p_estado, left(coalesce(p_diagnostico, ''), 500))
  on conflict (organization_id, id) do update set estado = excluded.estado, diagnostico = excluded.diagnostico, verificado_em = now();
  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after)
  values (auth.uid(), 'user', 'omega.verificar_integracao', 'omega_integracao', p_id, jsonb_build_object('estado', p_estado));
end;
$$;

create or replace function public.omega_sincronizar_registo(p_tarefas jsonb)
returns int
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_org uuid := public.omega_org_padrao();
  v_n int;
begin
  perform public.exigir_papel(array['admin']::public.user_role[]);
  if jsonb_typeof(p_tarefas) <> 'array' or jsonb_array_length(p_tarefas) > 200 then
    raise exception 'registo inválido' using errcode = '22023';
  end if;
  insert into public.omega_registo (organization_id, task_id, titulo, estado, dados)
  select v_org, t->>'task_id', t->>'titulo', t->>'estado', t
  from jsonb_array_elements(p_tarefas) t
  on conflict (organization_id, task_id) do update set titulo = excluded.titulo, estado = excluded.estado, dados = excluded.dados, actualizado_em = now();
  get diagnostics v_n = row_count;
  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after)
  values (auth.uid(), 'user', 'omega.sincronizar_registo', 'omega_registo', v_org::text, jsonb_build_object('n', v_n));
  return v_n;
end;
$$;

revoke all on function public.omega_org_padrao() from public, anon;
revoke all on function public.omega_sincronizar_agentes(jsonb) from public, anon;
revoke all on function public.omega_criar_execucao(text, text, jsonb, text, uuid) from public, anon;
revoke all on function public.omega_transitar_execucao(uuid, text, jsonb, text, text, jsonb) from public, anon;
revoke all on function public.omega_pedir_aprovacao(uuid, text, text, jsonb, int) from public, anon;
revoke all on function public.omega_decidir_aprovacao(uuid, text, text, text) from public, anon;
revoke all on function public.omega_registar_integracao(text, text, text) from public, anon;
revoke all on function public.omega_sincronizar_registo(jsonb) from public, anon;
grant execute on function public.omega_org_padrao() to authenticated;
grant execute on function public.omega_sincronizar_agentes(jsonb) to authenticated;
grant execute on function public.omega_criar_execucao(text, text, jsonb, text, uuid) to authenticated;
grant execute on function public.omega_transitar_execucao(uuid, text, jsonb, text, text, jsonb) to authenticated;
grant execute on function public.omega_pedir_aprovacao(uuid, text, text, jsonb, int) to authenticated;
grant execute on function public.omega_decidir_aprovacao(uuid, text, text, text) to authenticated;
grant execute on function public.omega_registar_integracao(text, text, text) to authenticated;
grant execute on function public.omega_sincronizar_registo(jsonb) to authenticated;
