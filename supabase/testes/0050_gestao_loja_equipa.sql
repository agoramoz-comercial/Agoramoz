-- Teste da 0050 numa base local descartável (stub-auth.sql + migrações). NUNCA correr no Supabase.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'a@x'), ('00000000-0000-0000-0000-00000000000b', 'b@x'),
  ('00000000-0000-0000-0000-00000000000c', 'c@x'), ('00000000-0000-0000-0000-00000000000d', 'd@x') on conflict do nothing;
insert into public.profiles (id, display_name, role, active) values
  ('00000000-0000-0000-0000-00000000000a', 'Admin', 'admin', true),
  ('00000000-0000-0000-0000-00000000000b', 'Comercial', 'comercial', true);
insert into public.acessos_modulo (user_id, modulo) values ('00000000-0000-0000-0000-00000000000b', 'energia');
insert into public.contacts (id, name, email, normalized_email) values ('90000000-0000-0000-0000-000000000001', 'C', 'c1@x.test', 'c1@x.test');
insert into public.deals (contact_id, stage, owner_id)
select '90000000-0000-0000-0000-000000000001', f, '00000000-0000-0000-0000-00000000000b' from unnest(array['novo', 'ganho']) f;

create function pg_temp.falha(q text, codigo text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlstate = codigo then return; end if; raise;
  end;
  raise exception 'devia falhar com %: %', codigo, q;
end $$;
create function pg_temp.igual(a anyelement, b anyelement, o text) returns void language plpgsql as $$
begin if a is distinct from b then raise exception '%: % <> %', o, a, b; end if; end $$;

-- ------------------------------------------------ loja: comercial cria, edita e retira; não elimina
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
set local role authenticated;
select pg_temp.igual(public.guardar_produto_loja('oficina', true, null, 5000, '{"nome": "Oficina"}'), '{"id": "oficina", "revisao": 1}'::jsonb, 'criar');
select pg_temp.falha($$select public.guardar_produto_loja('oficina', true, null, 5000, '{"nome": "Outra"}')$$, '23514');
select pg_temp.falha($$select public.guardar_produto_loja('obrigado', true, null, 5000, '{"nome": "X"}')$$, '22023');
select pg_temp.falha($$select public.guardar_produto_loja('sem-nome', true, null, 5000, '{"nome": " "}')$$, '22023');
select pg_temp.igual((public.guardar_produto_loja('oficina', false, 1, null, '{"nome": "Oficina 2"}')->>'revisao')::int, 2, 'editar');
select pg_temp.falha($$select public.guardar_produto_loja('oficina', false, 1, null, '{"nome": "Velho"}')$$, 'PT409');
select public.guardar_produto_loja('diagnostico-x', false, 0, 9900, '{"nome": "Do catálogo"}');
select public.gerir_produto_loja('oficina', 'repor', 0);
select pg_temp.falha($$select public.gerir_produto_loja('oficina', 'repor', 0)$$, '22023');
select public.gerir_produto_loja('so-codigo', 'retirar', 700);
select pg_temp.falha($$select public.gerir_produto_loja('oficina', 'eliminar', 0)$$, '42501');
select pg_temp.falha($$select * from public.loja_produtos$$, '42501');
select pg_temp.falha($$select public.gerir_perfil('00000000-0000-0000-0000-00000000000a', 'remover')$$, '42501');
select pg_temp.falha($$select * from public.equipa_contas()$$, '42501');
reset role;
select pg_temp.igual((select string_agg(produto_id || ':' || criado || ':' || preco_confirmado || ':' || (retirado_em is null), ',' order by produto_id)
  from public.loja_produtos where produto_id in ('oficina', 'diagnostico-x', 'so-codigo')),
  'diagnostico-x:false:false:true,oficina:true:false:true,so-codigo:false:false:false', 'linhas da loja');

-- admin: elimina o que criou e nunca vendeu; o resto fica
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
set local role authenticated;
select pg_temp.falha($$select public.gerir_produto_loja('diagnostico-x', 'eliminar', 0)$$, '22023');
reset role;
insert into public.loja_encomendas (produto_id, valor_cents, contacto) values ('oficina', 5000, '{}');
set local role authenticated;
select pg_temp.falha($$select public.gerir_produto_loja('oficina', 'eliminar', 0)$$, '22023');
reset role;
delete from public.loja_encomendas where produto_id = 'oficina';
set local role authenticated;
select public.gerir_produto_loja('oficina', 'eliminar', 0);
reset role;
select pg_temp.igual((select count(*)::int from public.loja_produtos where produto_id = 'oficina'), 0, 'eliminado');

-- ------------------------------------------------ equipa: convite
set local role authenticated;
select public.convidar_perfil('00000000-0000-0000-0000-00000000000c', 'Convidada', 'admin', repeat('a', 64));
select pg_temp.falha($$select public.convidar_perfil('00000000-0000-0000-0000-00000000000c', 'Outra vez', 'admin', repeat('b', 64))$$, '23505');
select pg_temp.falha($$select * from public.equipa_convites$$, '42501');
select pg_temp.falha($$select public.aceitar_convite(repeat('a', 64))$$, '42501');
-- por aceitar não entra, não se activa à mão e não conta como administrador
select pg_temp.falha($$select public.definir_perfil_activo('00000000-0000-0000-0000-00000000000c', true)$$, '23514');
select pg_temp.falha($$select public.definir_papel('00000000-0000-0000-0000-00000000000a', 'leitura')$$, '23514');
select public.renovar_convite('00000000-0000-0000-0000-00000000000c', repeat('b', 64));
reset role;
set local role service_role;
select pg_temp.igual((select count(*)::int from public.convite_valido(repeat('a', 64))), 0, 'convite antigo morre');
select pg_temp.igual((select email from public.convite_valido(repeat('b', 64))), 'c@x', 'convite novo vale');
select public.aceitar_convite(repeat('b', 64));
select pg_temp.falha($$select public.aceitar_convite(repeat('b', 64))$$, 'P0002');
reset role;
select pg_temp.igual((select active and convite_em is null from public.profiles where display_name = 'Convidada'), true, 'aceite');

-- expirado
set local role authenticated;
select public.convidar_perfil('00000000-0000-0000-0000-00000000000d', 'Engano', 'leitura', repeat('d', 64));
reset role;
update public.equipa_convites set expira_em = now() - interval '1 minute';
select pg_temp.igual((select count(*)::int from public.convite_valido(repeat('d', 64))), 0, 'expirado');
select pg_temp.falha($$select public.aceitar_convite(repeat('d', 64))$$, 'P0002');

-- remover, repor e cancelar
set local role authenticated;
select pg_temp.igual((select oportunidades from public.equipa_contas() where email = 'b@x'), 1, 'oportunidades abertas');
select pg_temp.falha($$select public.gerir_perfil('00000000-0000-0000-0000-00000000000a', 'remover')$$, '23514');
select pg_temp.falha($$select public.gerir_perfil('00000000-0000-0000-0000-00000000000b', 'cancelar')$$, '22023');
select pg_temp.falha($$select public.gerir_perfil('00000000-0000-0000-0000-00000000000d', 'remover')$$, '22023');
select public.gerir_perfil('00000000-0000-0000-0000-00000000000b', 'remover');
select pg_temp.falha($$select public.gerir_perfil('00000000-0000-0000-0000-00000000000b', 'remover')$$, '22023');
select public.gerir_perfil('00000000-0000-0000-0000-00000000000d', 'cancelar');
reset role;
select pg_temp.igual((select count(*)::int from auth.users where email in ('b@x', 'd@x')), 1, 'a conta removida fica; a do convite cancelado sai');
select pg_temp.igual((select count(*)::int from public.acessos_modulo), 0, 'módulos retirados');
select pg_temp.igual((select before -> 'modulos' from public.audit_log where action = 'perfil.remover'), '["energia"]'::jsonb, 'módulos no registo');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
set local role authenticated;
select pg_temp.igual(public.is_staff(), false, 'removido não entra');
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
set local role authenticated;
select public.gerir_perfil('00000000-0000-0000-0000-00000000000b', 'repor');
reset role;
-- a convidada (admin) remove o outro admin; depois não se pode remover a si, que é a última
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', true);
set local role authenticated;
select public.gerir_perfil('00000000-0000-0000-0000-00000000000a', 'remover');
select pg_temp.falha($$select public.definir_papel('00000000-0000-0000-0000-00000000000c', 'leitura')$$, '23514');
set local role anon;
select pg_temp.falha($$select public.gerir_perfil('00000000-0000-0000-0000-00000000000b', 'remover')$$, '42501');
reset role;
rollback;
\echo 0050 OK
