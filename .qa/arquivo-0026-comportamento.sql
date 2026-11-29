-- ============================================================================
-- QA da 0026 — arquivar/repor, apagar rascunhos e textos do site. Postgres local
-- descartável (NUNCA em produção), com 0001–0026 sobre stubs mínimos:
--   psql … -v ON_ERROR_STOP=1 -f .qa/arquivo-0026-comportamento.sql
-- Cada bloco levanta excepção se o comportamento não for o esperado.
-- ============================================================================
begin;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000c');
insert into public.profiles (id, role, display_name) values
  ('00000000-0000-0000-0000-00000000000a', 'admin', 'Admin QA'),
  ('00000000-0000-0000-0000-00000000000c', 'comercial', 'Comercial QA');
insert into public.organisations (id, name, normalized_name) values ('10000000-0000-0000-0000-000000000001', 'Exemplo QA', 'exemplo qa');
insert into public.questionnaires (id, slug, name, kind)
  values ('20000000-0000-0000-0000-000000000001', 'qa-rascunho', 'Rascunho QA', 'survey');

-- comercial arquiva e repõe
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select public.arquivar_registo('organisations', '10000000-0000-0000-0000-000000000001', true);
do $$ begin
  if (select arquivado_em from public.organisations where id = '10000000-0000-0000-0000-000000000001') is null
  then raise exception 'arquivar falhou'; end if; end $$;
select public.arquivar_registo('organisations', '10000000-0000-0000-0000-000000000001', false);

-- tabela fora da lista é recusada
do $$ begin
  perform public.arquivar_registo('profiles', '00000000-0000-0000-0000-00000000000a', true);
  raise exception 'devia recusar tabela';
exception when sqlstate '22023' then null; end $$;

-- comercial não apaga
do $$ begin
  perform public.apagar_rascunho('questionnaires', '20000000-0000-0000-0000-000000000001');
  raise exception 'comercial apagou';
exception when sqlstate '42501' then null; end $$;

-- comercial não escreve textos do site
do $$ begin
  perform public.guardar_texto_site('inicio.hero', 'pt', '{"titulo":"x"}', true);
  raise exception 'comercial publicou';
exception when sqlstate '42501' then null; end $$;

-- admin apaga um rascunho e publica um texto
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select public.apagar_rascunho('questionnaires', '20000000-0000-0000-0000-000000000001');
do $$ begin
  if exists (select 1 from public.questionnaires where id = '20000000-0000-0000-0000-000000000001')
  then raise exception 'rascunho não apagado'; end if; end $$;
select public.guardar_texto_site('inicio.hero', 'pt', '{"titulo":"Exemplo"}', false);
select public.guardar_texto_site('inicio.hero', 'pt', '{"titulo":"Exemplo 2"}', true);
do $$ begin
  if (select max(versao) from public.site_textos where chave = 'inicio.hero') <> 2 then raise exception 'versões'; end if;
  if (select count(*) from public.audit_log where action like 'registo.%' or action like 'site.%') < 5
  then raise exception 'auditoria em falta'; end if; end $$;

-- o público só lê a versão publicada
set local role anon;
do $$ begin
  if (select count(*) from public.site_textos) <> 1 then raise exception 'anon vê rascunhos'; end if; end $$;
reset role;
rollback;
select 'ok 0026' as resultado;
