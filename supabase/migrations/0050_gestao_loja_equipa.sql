-- 0050 — Loja: criar, editar e retirar produtos. Equipa: convidar e remover acessos.
--
-- Loja
-- 1. Os textos do catálogo continuam no código; `conteudo` sobrepõe-se a eles, e
--    num produto criado no painel (`criado`) é a única fonte.
-- 2. Um produto novo nasce fora da loja e sem preço confirmado: pôr à vista e
--    ligar a compra são dois passos de uma pessoa.
-- 3. Retirar não apaga. Só se elimina um produto criado no painel que nunca teve
--    encomendas nem diagnósticos.
--
-- Equipa
-- 4. Remover NÃO apaga a conta: há registos com ON DELETE CASCADE e RESTRICT
--    ligados a ela. O perfil fica sem acesso e o nome continua no histórico.
-- 5. Um convite por aceitar está inactivo: não conta como administrador, por isso
--    não serve para «substituir» o último que existe mesmo.
-- 6. O código do convite guarda-se só em hash, numa tabela que a API não lê.
set lock_timeout = '4s';

-- ---------------------------------------------------------------- loja
alter table public.loja_produtos add column if not exists conteudo jsonb;
alter table public.loja_produtos add column if not exists criado boolean not null default false;
alter table public.loja_produtos add column if not exists retirado_em timestamptz;
alter table public.loja_produtos add column if not exists revisao integer not null default 1;
alter table public.loja_produtos drop constraint if exists loja_produtos_conteudo_check;
alter table public.loja_produtos add constraint loja_produtos_conteudo_check
  check ((conteudo is null and not criado) or (jsonb_typeof(conteudo) = 'object' and pg_column_size(conteudo) < 65536));

create or replace function public.guardar_produto_loja(
  p_id text,
  p_novo boolean,
  p_revisao integer,
  p_preco_cents integer,
  p_conteudo jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
set lock_timeout = '4s'
as $$
declare
  l public.loja_produtos;
begin
  perform public.exigir_papel(array['admin', 'comercial']::public.user_role[]);
  if p_id is null or p_id !~ '^[a-z0-9-]{3,60}$' or p_id = 'obrigado' then
    raise exception 'Endereço do produto inválido.' using errcode = '22023';
  end if;
  if p_conteudo is null or jsonb_typeof(p_conteudo) <> 'object' or coalesce(trim(p_conteudo ->> 'nome'), '') = '' then
    raise exception 'O produto precisa de um nome.' using errcode = '22023';
  end if;

  select * into l from public.loja_produtos where produto_id = p_id for update;
  if p_novo then
    if found then
      raise exception 'Já existe um produto com este endereço.' using errcode = '23514';
    end if;
    insert into public.loja_produtos (produto_id, preco_cents, preco_confirmado, conteudo, criado, retirado_em, updated_by)
    values (p_id, p_preco_cents, false, p_conteudo, true, now(), auth.uid()::text) returning * into l;
  elsif found then
    if l.revisao <> p_revisao then
      raise exception 'O produto mudou entretanto.' using errcode = 'PT409';
    end if;
    update public.loja_produtos
       set conteudo = p_conteudo, revisao = revisao + 1, updated_at = now(), updated_by = auth.uid()::text
     where produto_id = p_id returning * into l;
  else
    -- Produto do catálogo que ainda não tinha linha: fica com o preço proposto, por confirmar.
    insert into public.loja_produtos (produto_id, preco_cents, preco_confirmado, conteudo, updated_by)
    values (p_id, p_preco_cents, false, p_conteudo, auth.uid()::text) returning * into l;
  end if;

  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after)
  values (auth.uid(), 'user', case when p_novo then 'loja.criar' else 'loja.editar' end, 'loja_produto', p_id,
          jsonb_build_object('nome', p_conteudo ->> 'nome', 'revisao', l.revisao));
  return jsonb_build_object('id', p_id, 'revisao', l.revisao);
end;
$$;

create or replace function public.gerir_produto_loja(p_id text, p_accao text, p_preco_cents integer)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
set lock_timeout = '4s'
as $$
declare
  l public.loja_produtos;
begin
  if p_accao in ('retirar', 'repor') then
    perform public.exigir_papel(array['admin', 'comercial']::public.user_role[]);
  else
    perform public.exigir_papel(array['admin']::public.user_role[]);
  end if;
  if p_accao is null or p_accao not in ('retirar', 'repor', 'eliminar') then
    raise exception 'Acção desconhecida.' using errcode = '22023';
  end if;

  select * into l from public.loja_produtos where produto_id = p_id for update;
  if not found then
    if p_accao <> 'retirar' then
      raise exception 'Produto inexistente.' using errcode = 'P0002';
    end if;
    insert into public.loja_produtos (produto_id, preco_cents, preco_confirmado)
    values (p_id, p_preco_cents, false) returning * into l;
  end if;

  if p_accao = 'eliminar' then
    if not l.criado then
      raise exception 'Este produto faz parte do catálogo. Pode retirá-lo da loja, mas não eliminá-lo.' using errcode = '22023';
    end if;
    if exists (select 1 from public.loja_encomendas where produto_id = p_id)
       or exists (select 1 from public.diagnosticos_completos where produto_id = p_id) then
      raise exception 'Este produto já teve encomendas. Fica guardado; retire-o da loja.' using errcode = '22023';
    end if;
    delete from public.loja_produtos where produto_id = p_id;
  else
    if (p_accao = 'retirar') = (l.retirado_em is not null) then
      raise exception 'Nada para fazer: o produto já mudou.' using errcode = '22023';
    end if;
    update public.loja_produtos
       set retirado_em = case when p_accao = 'retirar' then now() end,
           revisao = revisao + 1, updated_at = now(), updated_by = auth.uid()::text
     where produto_id = p_id;
  end if;

  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, before)
  values (auth.uid(), 'user', 'loja.' || p_accao, 'loja_produto', p_id,
          case when p_accao = 'eliminar' then jsonb_build_object('nome', l.conteudo ->> 'nome', 'preco_cents', l.preco_cents) end);
  return jsonb_build_object('id', p_id, 'ficheiros', case when p_accao = 'eliminar' then l.ficheiros else '[]'::jsonb end);
end;
$$;

-- ---------------------------------------------------------------- equipa
alter table public.profiles add column if not exists convite_em timestamptz;
alter table public.profiles add column if not exists removido_em timestamptz;
alter table public.profiles drop constraint if exists profiles_sem_acesso_check;
alter table public.profiles add constraint profiles_sem_acesso_check
  check (not active or (convite_em is null and removido_em is null));

create table if not exists public.equipa_convites (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  codigo_hash text not null unique check (codigo_hash ~ '^[0-9a-f]{64}$'),
  expira_em timestamptz not null
);
alter table public.equipa_convites enable row level security;
revoke all on public.equipa_convites from public, anon, authenticated;

-- A conta (auth.users) é criada pelo servidor; aqui nasce o perfil, sem acesso.
create or replace function public.convidar_perfil(p_user uuid, p_nome text, p_papel public.user_role, p_hash text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  perform public.exigir_papel(array['admin']::public.user_role[]);
  if coalesce(trim(p_nome), '') = '' then
    raise exception 'Escreva o nome da pessoa.' using errcode = '22023';
  end if;
  insert into public.profiles (id, display_name, role, active, convite_em)
  values (p_user, left(trim(p_nome), 120), p_papel, false, now());
  insert into public.equipa_convites (user_id, codigo_hash, expira_em) values (p_user, p_hash, now() + interval '7 days');
  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after)
  values (auth.uid(), 'user', 'perfil.convidar', 'profile', p_user::text, jsonb_build_object('role', p_papel));
  return jsonb_build_object('id', p_user);
end;
$$;

-- Um convite novo invalida o anterior.
create or replace function public.renovar_convite(p_user uuid, p_hash text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  perform public.exigir_papel(array['admin']::public.user_role[]);
  update public.profiles set convite_em = now() where id = p_user and convite_em is not null;
  if not found then
    raise exception 'Este convite já foi aceite ou cancelado.' using errcode = '22023';
  end if;
  insert into public.equipa_convites (user_id, codigo_hash, expira_em) values (p_user, p_hash, now() + interval '7 days')
  on conflict (user_id) do update set codigo_hash = excluded.codigo_hash, expira_em = excluded.expira_em;
  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id)
  values (auth.uid(), 'user', 'perfil.renovar_convite', 'profile', p_user::text);
  return jsonb_build_object('id', p_user);
end;
$$;

-- remover: tira o acesso e guarda o histórico. repor: devolve-o.
-- cancelar: só um convite nunca aceite; apaga a conta, que não tem nada.
create or replace function public.gerir_perfil(p_user uuid, p_accao text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
set lock_timeout = '4s'
as $$
declare
  p public.profiles;
  v_modulos jsonb;
begin
  perform public.exigir_papel(array['admin']::public.user_role[]);
  if p_accao is null or p_accao not in ('remover', 'repor', 'cancelar') then
    raise exception 'Acção desconhecida.' using errcode = '22023';
  end if;
  -- Todos os administradores, sempre pela mesma ordem: dois pedidos cruzados não deixam a casa sem nenhum.
  perform 1 from public.profiles where role = 'admin' order by id for update;
  select * into p from public.profiles where id = p_user for update;
  if not found then
    raise exception 'Perfil inexistente.' using errcode = 'P0002';
  end if;

  if p_accao = 'remover' then
    if p_user = auth.uid() then
      raise exception 'Não é possível remover o próprio acesso.' using errcode = '23514';
    end if;
    if p.removido_em is not null or p.convite_em is not null then
      raise exception 'Nada para fazer: o acesso já mudou.' using errcode = '22023';
    end if;
    if p.role = 'admin' and p.active
       and (select count(*) from public.profiles where role = 'admin' and active) <= 1 then
      raise exception 'Não é possível remover o último administrador activo.' using errcode = '23514';
    end if;
    select jsonb_agg(modulo order by modulo) into v_modulos from public.acessos_modulo where user_id = p_user;
    delete from public.acessos_modulo where user_id = p_user;
    update public.profiles set active = false, removido_em = now() where id = p_user;
  elsif p_accao = 'repor' then
    if p.removido_em is null then
      raise exception 'Nada para fazer: o acesso já mudou.' using errcode = '22023';
    end if;
    update public.profiles set removido_em = null, active = true where id = p_user;
  else
    if p.convite_em is null then
      raise exception 'Este convite já foi aceite ou cancelado.' using errcode = '22023';
    end if;
    delete from auth.users where id = p_user;
  end if;

  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, before)
  values (auth.uid(), 'user', 'perfil.' || p_accao, 'profile', p_user::text,
          jsonb_strip_nulls(jsonb_build_object('nome', p.display_name, 'role', p.role, 'modulos', v_modulos)));
  return jsonb_build_object('id', p_user);
end;
$$;

-- E-mail, validade do convite e oportunidades abertas de cada pessoa: só para administradores.
create or replace function public.equipa_contas()
returns table (id uuid, email text, convite_expira_em timestamptz, oportunidades integer)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  perform public.exigir_papel(array['admin']::public.user_role[]);
  return query
    select p.id, u.email::text, c.expira_em,
           (select count(*)::int from public.deals d
             where d.owner_id = p.id and d.apagado_em is null and d.stage not in ('ganho', 'perdido'))
      from public.profiles p
      join auth.users u on u.id = p.id
      left join public.equipa_convites c on c.user_id = p.id;
end;
$$;

-- As duas seguintes são só do servidor (service_role), a partir da página do convite.
create or replace function public.convite_valido(p_hash text)
returns table (user_id uuid, nome text, email text)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select p.id, p.display_name, u.email::text
    from public.equipa_convites c
    join public.profiles p on p.id = c.user_id and p.convite_em is not null and p.removido_em is null
    join auth.users u on u.id = p.id
   where c.codigo_hash = p_hash and c.expira_em > now();
$$;

create or replace function public.aceitar_convite(p_hash text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user uuid;
begin
  delete from public.equipa_convites where codigo_hash = p_hash and expira_em > now() returning user_id into v_user;
  if v_user is null then
    raise exception 'Convite inválido.' using errcode = 'P0002';
  end if;
  update public.profiles set active = true, convite_em = null where id = v_user and convite_em is not null and removido_em is null;
  if not found then
    raise exception 'Convite inválido.' using errcode = 'P0002';
  end if;
  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id)
  values (v_user, 'user', 'perfil.aceitar_convite', 'profile', v_user::text);
  return v_user;
end;
$$;

revoke all on function public.guardar_produto_loja(text, boolean, integer, integer, jsonb) from public, anon;
revoke all on function public.gerir_produto_loja(text, text, integer) from public, anon;
revoke all on function public.convidar_perfil(uuid, text, public.user_role, text) from public, anon;
revoke all on function public.renovar_convite(uuid, text) from public, anon;
revoke all on function public.gerir_perfil(uuid, text) from public, anon;
revoke all on function public.equipa_contas() from public, anon;
revoke all on function public.convite_valido(text) from public, anon, authenticated;
revoke all on function public.aceitar_convite(text) from public, anon, authenticated;
grant execute on function public.guardar_produto_loja(text, boolean, integer, integer, jsonb) to authenticated;
grant execute on function public.gerir_produto_loja(text, text, integer) to authenticated;
grant execute on function public.convidar_perfil(uuid, text, public.user_role, text) to authenticated;
grant execute on function public.renovar_convite(uuid, text) to authenticated;
grant execute on function public.gerir_perfil(uuid, text) to authenticated;
grant execute on function public.equipa_contas() to authenticated;
grant execute on function public.convite_valido(text) to service_role;
grant execute on function public.aceitar_convite(text) to service_role;

reset lock_timeout;

notify pgrst, 'reload schema';
