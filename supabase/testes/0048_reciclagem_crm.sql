-- Teste da 0048 numa base local descartável (stub-auth.sql + migrações). NUNCA correr no Supabase.
\set ON_ERROR_STOP on
begin;
insert into public.profiles (id, display_name, role, active) values
  ('00000000-0000-0000-0000-00000000000a', 'Admin', 'admin', true),
  ('00000000-0000-0000-0000-00000000000b', 'Comercial', 'comercial', true);
insert into public.organisations (id, name, normalized_name) values
  ('50000000-0000-0000-0000-000000000001', 'Org 1', 'org 1'), ('50000000-0000-0000-0000-000000000002', 'Org 2', 'org 2');
insert into public.contacts (id, name, email, normalized_email, organisation_id)
select ('10000000-0000-0000-0000-00000000000' || n)::uuid, 'Teste ' || n, n || '@x.test', n || '@x.test',
       ('50000000-0000-0000-0000-00000000000' || case when n = 2 then 2 else 1 end)::uuid from generate_series(1, 3) n;
insert into public.responses (id, questionnaire_version_id, contact_id, raw, normalized, idempotency_key, input_fingerprint)
values ('20000000-0000-0000-0000-000000000001', (select id from public.questionnaire_versions limit 1),
       '10000000-0000-0000-0000-000000000001', '{}', '{}', repeat('1', 64), repeat('a', 64));
insert into public.diagnostics (id, response_id, ruleset_version, scoring_version, score, tier)
values ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'r', 's', 10, 'D');
-- 1 e 3 do contacto 1 (org 1); 2 ganha, do contacto 2 (org 2)
insert into public.deals (id, contact_id, organisation_id, stage) values
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'novo'),
  ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000002', 'ganho'),
  ('40000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'novo');

create function pg_temp.falha(q text, codigo text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlstate = codigo then return; end if; raise;
  end;
  raise exception 'devia falhar com %: %', codigo, q;
end $$;
create function pg_temp.igual(a anyelement, b anyelement, o text) returns void language plpgsql as $$
begin if a is distinct from b then raise exception '%: % <> %', o, a, b; end if; end $$;
grant usage on schema public to authenticated;

-- comercial: arquiva e repõe, não apaga, não vê a reciclagem
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
set local role authenticated;
select pg_temp.falha($$select public.gerir_crm('contacts', array['10000000-0000-0000-0000-000000000001'::uuid], 'apagar')$$, '42501');
select pg_temp.falha($$select * from public.listar_crm_apagados('contacts')$$, '42501');
select pg_temp.falha($$select public.impacto_crm('contacts', array['10000000-0000-0000-0000-000000000001'::uuid])$$, '42501');
select pg_temp.falha($$select public.gerir_crm('profiles', array['10000000-0000-0000-0000-000000000001'::uuid], 'arquivar')$$, '22023');
select pg_temp.igual((public.gerir_crm('contacts', array['10000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000003']::uuid[], 'arquivar')->>'feitos')::int, 2, 'arquivar');
select pg_temp.falha($$select public.gerir_crm('contacts', array['10000000-0000-0000-0000-000000000001'::uuid], 'arquivar')$$, 'P0002');
select public.gerir_crm('contacts', array['10000000-0000-0000-0000-000000000001'::uuid], 'repor');
select public.gerir_crm('deals', array['40000000-0000-0000-0000-000000000002'::uuid], 'arquivar');
select public.gerir_crm('organisations', array['50000000-0000-0000-0000-000000000002'::uuid], 'arquivar');

-- admin
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
select pg_temp.igual(public.impacto_crm('contacts', array['10000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002']::uuid[]),
  '{"protegidos": 1, "pessoas": 0, "oportunidades": 2, "diagnosticos": 1}'::jsonb, 'impacto');
-- uma oportunidade já na reciclagem não volta com o contacto
select public.gerir_crm('deals', array['40000000-0000-0000-0000-000000000003'::uuid], 'apagar');
reset role;
update public.deals set apagado_em = now() - interval '1 day' where id = '40000000-0000-0000-0000-000000000003';
set local role authenticated;
select pg_temp.igual(public.gerir_crm('contacts', array['10000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002']::uuid[], 'apagar'),
  '{"feitos": 1, "ligados": 2, "mantidos": 1}'::jsonb, 'apagar contactos');
select pg_temp.igual((select count(*)::int from public.contacts), 2, 'o apagado não se lê');
select pg_temp.igual((select count(*)::int from public.deals), 1, 'as oportunidades dele também não');
select pg_temp.igual((select count(*)::int from public.diagnostics), 0, 'nem os diagnósticos');
select pg_temp.igual((select ligados from public.listar_crm_apagados('contacts')), 2, 'reciclagem com ligados');
select pg_temp.falha($$select public.gerir_crm('deals', array['40000000-0000-0000-0000-000000000001'::uuid], 'recuperar')$$, '22023');
select pg_temp.falha($$select public.gerir_diagnosticos(array['30000000-0000-0000-0000-000000000001'::uuid], 'recuperar')$$, '22023');
select pg_temp.igual((public.gerir_crm('contacts', array['10000000-0000-0000-0000-000000000001'::uuid], 'recuperar')->>'ligados')::int, 2, 'recuperar');
select pg_temp.igual((select count(*)::int from public.deals), 2, 'só voltou a que saiu com ele');
select public.gerir_crm('deals', array['40000000-0000-0000-0000-000000000003'::uuid], 'recuperar');

-- organização: a que tem negócio ganho fica; a outra sai sem levar pessoas
select pg_temp.igual(public.gerir_crm('organisations', array['50000000-0000-0000-0000-000000000001','50000000-0000-0000-0000-000000000002']::uuid[], 'apagar'),
  '{"feitos": 1, "ligados": 0, "mantidos": 1}'::jsonb, 'apagar organizações');
select pg_temp.igual((select count(*)::int from public.contacts), 3, 'as pessoas ficam');

-- pedido novo: contacto e organização voltam sozinhos
select public.gerir_crm('contacts', array['10000000-0000-0000-0000-000000000001'::uuid], 'apagar');
reset role;
insert into public.deals (id, contact_id, organisation_id, stage) values
  ('40000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'novo');
set local role authenticated;
select pg_temp.igual((select count(*)::int from public.contacts where id = '10000000-0000-0000-0000-000000000001'), 1, 'contacto regressou');
select pg_temp.igual((select count(*)::int from public.organisations where id = '50000000-0000-0000-0000-000000000001'), 1, 'organização regressou');
reset role;
select pg_temp.igual((select count(*)::int from public.audit_log where action like '%.regressou'), 2, 'auditoria do regresso');
update public.contacts set organisation_id = organisation_id;
set local role authenticated;

-- eliminar: só da reciclagem, e o protegido nunca
select pg_temp.falha($$select public.gerir_crm('contacts', array['10000000-0000-0000-0000-000000000001'::uuid], 'eliminar')$$, 'P0002');
select public.gerir_crm('contacts', array['10000000-0000-0000-0000-000000000001'::uuid], 'apagar');
reset role;
update public.deals set stage = 'ganho' where id = '40000000-0000-0000-0000-000000000004';
set local role authenticated;
select pg_temp.igual((public.gerir_crm('contacts', array['10000000-0000-0000-0000-000000000001'::uuid], 'eliminar')->>'mantidos')::int, 1, 'eliminar protege');
reset role;
update public.deals set stage = 'novo' where id = '40000000-0000-0000-0000-000000000004';
set local role authenticated;
select public.gerir_crm('contacts', array['10000000-0000-0000-0000-000000000001'::uuid], 'eliminar');
select public.gerir_crm('organisations', array['50000000-0000-0000-0000-000000000001'::uuid], 'apagar');
select public.gerir_crm('organisations', array['50000000-0000-0000-0000-000000000001'::uuid], 'eliminar');
reset role;
select pg_temp.igual((select count(*)::int from public.deals), 1, 'oportunidades eliminadas com o contacto');
select pg_temp.igual((select count(*)::int from public.responses), 0, 'respostas eliminadas');
select pg_temp.igual((select organisation_id from public.contacts where id = '10000000-0000-0000-0000-000000000003'), null, 'a pessoa ficou sem organização');
set local role anon;
select pg_temp.falha($$select public.gerir_crm('contacts', array['10000000-0000-0000-0000-000000000002'::uuid], 'arquivar')$$, '42501');
select pg_temp.falha($$select public.oportunidade_protegida('40000000-0000-0000-0000-000000000002')$$, '42501');
rollback;
\echo 0048 OK
