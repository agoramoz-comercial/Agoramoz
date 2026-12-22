-- Teste da 0047 numa base local descartável (stub-auth.sql + migrações). NUNCA correr no Supabase.
\set ON_ERROR_STOP on
begin;
insert into public.profiles (id, display_name, role, active) values
  ('00000000-0000-0000-0000-00000000000a', 'Admin', 'admin', true),
  ('00000000-0000-0000-0000-00000000000b', 'Comercial', 'comercial', true);
insert into public.contacts (id, name, email, normalized_email) values ('10000000-0000-0000-0000-000000000001', 'Teste', 't@x.test', 't@x.test');
insert into public.responses (id, questionnaire_version_id, contact_id, raw, normalized, idempotency_key, input_fingerprint)
select ('20000000-0000-0000-0000-00000000000' || n)::uuid, (select id from public.questionnaire_versions limit 1),
       '10000000-0000-0000-0000-000000000001', '{}', '{}', repeat(n::text, 64), repeat('a', 64) from generate_series(1, 4) n;
insert into public.diagnostics (id, response_id, ruleset_version, scoring_version, score, tier)
select ('30000000-0000-0000-0000-00000000000' || n)::uuid, ('20000000-0000-0000-0000-00000000000' || n)::uuid, 'r', 's', 10, 'D' from generate_series(1, 4) n;
insert into public.deals (id, contact_id, source_response_id, stage)
select ('40000000-0000-0000-0000-00000000000' || n)::uuid, '10000000-0000-0000-0000-000000000001', ('20000000-0000-0000-0000-00000000000' || n)::uuid,
       case when n = 2 then 'ganho' else 'novo' end from generate_series(1, 3) n;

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

-- comercial: cancela e repõe, mas não apaga
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
set local role authenticated;
select pg_temp.falha($$select public.gerir_diagnosticos(array['30000000-0000-0000-0000-000000000001'::uuid], 'apagar')$$, '42501');
select pg_temp.falha($$select * from public.listar_diagnosticos_apagados()$$, '42501');
select pg_temp.falha($$select public.gerir_diagnosticos(array['30000000-0000-0000-0000-000000000001'::uuid], 'cancelar')$$, '22023');
select pg_temp.igual((public.gerir_diagnosticos(array['30000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000004']::uuid[], 'cancelar', 'teste')->>'feitos')::int, 2, 'cancelar');
select pg_temp.falha($$select public.gerir_diagnosticos(array['30000000-0000-0000-0000-000000000001'::uuid], 'cancelar', 'teste')$$, 'P0002');
select pg_temp.falha($$select public.enviar_para_revisao('30000000-0000-0000-0000-000000000001', 1)$$, '22023');
select public.gerir_diagnosticos(array['30000000-0000-0000-0000-000000000001'::uuid], 'repor');
select public.enviar_para_revisao('30000000-0000-0000-0000-000000000001', 1);

-- admin: apaga com a oportunidade; a ganha fica
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
select pg_temp.falha($$select public.gerir_diagnosticos(array['30000000-0000-0000-0000-000000000001'::uuid], 'eliminar')$$, 'P0002');
select pg_temp.falha($$select public.gerir_diagnosticos(array['30000000-0000-0000-0000-000000000001'::uuid], 'xpto')$$, '22023');
select pg_temp.igual(public.gerir_diagnosticos(array['30000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000002']::uuid[], 'apagar', null, true),
  '{"feitos": 2, "mantidas": 1, "oportunidades": 1}'::jsonb, 'apagar');
select public.gerir_diagnosticos(array['30000000-0000-0000-0000-000000000003'::uuid], 'apagar');
select pg_temp.igual((select count(*)::int from public.diagnostics), 1, 'os apagados não se lêem pela sessão');
select pg_temp.igual((select count(*)::int from public.deals), 2, 'só a oportunidade pedida saiu');
select pg_temp.igual((select count(*)::int from public.listar_diagnosticos_apagados()), 3, 'reciclagem');
select pg_temp.igual((select count(*)::int from public.listar_diagnosticos_apagados() where com_oportunidade), 1, 'reciclagem com oportunidade');

select pg_temp.igual((public.gerir_diagnosticos(array['30000000-0000-0000-0000-000000000001'::uuid], 'recuperar')->>'oportunidades')::int, 1, 'recuperar');
select pg_temp.igual((select count(*)::int from public.deals), 3, 'a oportunidade voltou');
select public.gerir_diagnosticos(array['30000000-0000-0000-0000-000000000001'::uuid], 'apagar', null, true);
select public.gerir_diagnosticos(array['30000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000003']::uuid[], 'eliminar');
reset role;
select pg_temp.igual((select count(*)::int from public.diagnostics), 2, 'eliminados');
select pg_temp.igual((select count(*)::int from public.responses), 2, 'submissões eliminadas');
select pg_temp.igual((select count(*)::int from public.deals), 2, 'só saiu a oportunidade apagada em conjunto');
select pg_temp.igual((select count(*)::int from public.contacts), 1, 'o contacto fica');
select pg_temp.igual((select count(*)::int from public.audit_log where action like 'diagnostico.%' and action <> 'diagnostico.enviar_para_revisao'), 10, 'auditoria');
set local role anon;
select pg_temp.falha($$select public.gerir_diagnosticos(array['30000000-0000-0000-0000-000000000002'::uuid], 'cancelar', 'teste')$$, '42501');
rollback;
\echo 0047 OK
