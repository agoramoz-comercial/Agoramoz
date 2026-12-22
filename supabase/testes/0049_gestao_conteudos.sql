-- Teste da 0049 numa base local descartável (stub-auth.sql + migrações). NUNCA correr no Supabase.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b') on conflict do nothing;
insert into public.profiles (id, display_name, role, active) values
  ('00000000-0000-0000-0000-00000000000a', 'Admin', 'admin', true),
  ('00000000-0000-0000-0000-00000000000b', 'Comercial', 'comercial', true);
-- 1 rascunho; 2 enviada; 3 enviada e de volta a rascunho; 4 arquivada à moda antiga
insert into public.propostas (id, projeto, cliente, moeda, total, estado, criada_por)
select ('60000000-0000-0000-0000-00000000000' || n)::uuid, 'P' || n, 'C', 'MZN', 1,
       (array['rascunho', 'enviada', 'rascunho', 'arquivada'])[n], '00000000-0000-0000-0000-00000000000a' from generate_series(1, 4) n;
insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after)
values ('00000000-0000-0000-0000-00000000000a', 'user', 'proposta.estado', 'proposta', '60000000-0000-0000-0000-000000000003', '{"estado": "enviada"}');
-- 1 rascunho; 2 publicado; 3 rascunho
insert into public.news_artigos (id, slug, titulo, analise, estado, publicado_em)
select ('70000000-0000-0000-0000-00000000000' || n)::uuid, 'artigo-' || n, 'Artigo ' || n, '{}',
       case n when 2 then 'publicado' else 'rascunho' end, case n when 2 then now() end from generate_series(1, 3) n;
insert into public.news_anuncios (id, slug, titulo, cta, destino, activo) values
  ('80000000-0000-0000-0000-000000000001', 'anuncio-1', 'Anúncio 1', 'Ver', '/loja', true);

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

-- comercial: arquiva e repõe, não elimina
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
set local role authenticated;
select pg_temp.falha($$select public.gerir_conteudos('propostas', array['60000000-0000-0000-0000-000000000001'::uuid], 'eliminar')$$, '42501');
select pg_temp.falha($$select public.gerir_conteudos('deals', array['60000000-0000-0000-0000-000000000001'::uuid], 'arquivar')$$, '22023');
select pg_temp.falha($$select public.gerir_conteudos('propostas', '{}', 'arquivar')$$, '22023');
select pg_temp.falha($$select public.gerir_conteudos('propostas', array['60000000-0000-0000-0000-000000000001'::uuid], 'xpto')$$, '42501');
select pg_temp.igual(public.gerir_conteudos('propostas', array['60000000-0000-0000-0000-000000000002','60000000-0000-0000-0000-000000000004']::uuid[], 'arquivar'),
  '{"feitos": 1, "mantidos": 0}'::jsonb, 'arquivar proposta');
select pg_temp.falha($$select public.gerir_conteudos('propostas', array['60000000-0000-0000-0000-000000000002'::uuid], 'arquivar')$$, 'P0002');
select pg_temp.igual((public.gerir_conteudos('propostas', array['60000000-0000-0000-0000-000000000002','60000000-0000-0000-0000-000000000004']::uuid[], 'repor')->>'feitos')::int, 2, 'repor propostas');
select pg_temp.igual((select string_agg(estado || revisao, ',' order by id) from public.propostas where id::text ~ '[24]$'), 'enviada3,rascunho2', 'a enviada volta enviada');

-- artigos: arquivar tira do jornal; repor volta a rascunho
select pg_temp.igual(public.impacto_conteudos('news_artigos', array['70000000-0000-0000-0000-000000000001','70000000-0000-0000-0000-000000000002']::uuid[]),
  '{"no_ar": 1, "protegidos": 1}'::jsonb, 'impacto artigos');
select public.gerir_conteudos('news_artigos', array['70000000-0000-0000-0000-000000000001','70000000-0000-0000-0000-000000000002']::uuid[], 'arquivar');
select public.gerir_conteudos('news_artigos', array['70000000-0000-0000-0000-000000000002'::uuid], 'repor');
select pg_temp.igual((select string_agg(estado, ',' order by id) from public.news_artigos), 'arquivado,rascunho,rascunho', 'estados dos artigos');

-- anúncios: arquivar desliga, arquivado não se liga, reposto volta desligado
select pg_temp.igual((public.impacto_conteudos('news_anuncios', array['80000000-0000-0000-0000-000000000001'::uuid])->>'no_ar')::int, 1, 'anúncio no ar');
select public.gerir_conteudos('news_anuncios', array['80000000-0000-0000-0000-000000000001'::uuid], 'arquivar');
select pg_temp.igual((select activo from public.news_anuncios), false, 'arquivar desliga');
select pg_temp.falha($$select public.definir_anuncio_activo('80000000-0000-0000-0000-000000000001', true)$$, '22023');
select public.gerir_conteudos('news_anuncios', array['80000000-0000-0000-0000-000000000001'::uuid], 'repor');
select pg_temp.igual((select activo from public.news_anuncios), false, 'reposto fica desligado');
select public.definir_anuncio_activo('80000000-0000-0000-0000-000000000001', true);

-- admin: elimina só o que nunca saiu
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
select pg_temp.falha($$select public.gerir_conteudos('news_anuncios', array['80000000-0000-0000-0000-000000000001'::uuid], 'eliminar')$$, '22023');
select pg_temp.igual(public.gerir_conteudos('propostas', array(select id from public.propostas), 'eliminar'), '{"feitos": 2, "mantidos": 2}'::jsonb, 'eliminar propostas');
select pg_temp.igual((select string_agg(projeto, ',' order by projeto) from public.propostas), 'P2,P3', 'ficam as que já foram enviadas');
select pg_temp.igual(public.gerir_conteudos('news_artigos', array(select id from public.news_artigos), 'eliminar'), '{"feitos": 2, "mantidos": 1}'::jsonb, 'eliminar artigos');
reset role;
select pg_temp.igual((select count(*)::int from public.audit_log where action = 'proposta.eliminar' and before ->> 'nome' is not null), 2, 'auditoria');
select pg_temp.igual((select count(*)::int from public.news_artigos where id::text ~ '2$'), 1, 'o que já foi publicado fica');
set local role anon;
select pg_temp.falha($$select public.gerir_conteudos('propostas', array['60000000-0000-0000-0000-000000000002'::uuid], 'arquivar')$$, '42501');
select pg_temp.falha($$select public.conteudo_protegido('propostas', '60000000-0000-0000-0000-000000000002')$$, '42501');
rollback;
\echo 0049 OK
