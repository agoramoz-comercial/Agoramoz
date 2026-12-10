-- ============================================================================
-- Verificação de estado — 0009 a 0015
-- ============================================================================
-- SÓ LEITURA. Não cria, não altera e não apaga nada. Pode correr as vezes que
-- quiser, com o site a funcionar.
--
-- UMA SÓ INSTRUÇÃO, de propósito: o SQL Editor do Supabase mostra apenas o
-- resultado da última, e numa versão anterior deste ficheiro as três linhas
-- que decidem o deploy ficavam escondidas atrás de uma contagem de colunas.
--
-- Copie a tabela inteira e envie. As linhas 18, 19 e 20 são as decisivas
-- para 0009/0010; a 21 para 0011; a 22 para 0012; a 23 e a 24 para 0013; a 25 para 0014;
-- a 26 e a 27 para 0015 (News), a 28 para 0016 (prazos do News), a 29 para
-- 0017 (Espaço CEnO), a 30 para 0018 (Gabinete do Fundador), a 31 para 0019
-- (CRM operacional), a 32 para 0020 (Propostas), a 33 para 0021 (Facturação), a 34 para 0022 (Cursos),
-- a 35 para 0023 (News: país, fotografia, análise profunda).
-- ============================================================================

with objecto(ordem, tipo, nome, achado) as (
  select 1, 'função', 'utm_limpo',
         (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname = 'utm_limpo')
  union all select 2, 'tabela', 'response_attribution',
         (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public' and c.relname = 'response_attribution' and c.relkind = 'r')
  union all select 3, 'política', 'response_attribution_select',
         (select count(*)::int from pg_policies where schemaname = 'public' and policyname = 'response_attribution_select')
  union all select 4, 'coluna', 'deals.acquisition_channel',
         (select count(*)::int from information_schema.columns
          where table_schema = 'public' and table_name = 'deals' and column_name = 'acquisition_channel')
  union all select 5, 'coluna', 'deals.acquisition_campaign',
         (select count(*)::int from information_schema.columns
          where table_schema = 'public' and table_name = 'deals' and column_name = 'acquisition_campaign')
  union all select 6, 'função', 'bloquear_atribuicao_da_oportunidade',
         (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname = 'bloquear_atribuicao_da_oportunidade')
  union all select 7, 'gatilho', 'deals_atribuicao_imutavel',
         (select count(*)::int from pg_trigger where tgname = 'deals_atribuicao_imutavel' and not tgisinternal)
  union all select 8, 'tabela', 'analytics_events',
         (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public' and c.relname = 'analytics_events' and c.relkind = 'r')
  union all select 9, 'política', 'analytics_events_select',
         (select count(*)::int from pg_policies where schemaname = 'public' and policyname = 'analytics_events_select')
  union all select 10, 'função', 'registar_oportunidade_criada',
         (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname = 'registar_oportunidade_criada')
  union all select 11, 'gatilho', 'deals_evento_criada',
         (select count(*)::int from pg_trigger where tgname = 'deals_evento_criada' and not tgisinternal)
  union all select 12, 'função', 'registar_oportunidade_ganha',
         (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname = 'registar_oportunidade_ganha')
  union all select 13, 'gatilho', 'deals_evento_ganha',
         (select count(*)::int from pg_trigger where tgname = 'deals_evento_ganha' and not tgisinternal)
  union all select 14, 'função', 'registar_documento_visto',
         (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname = 'registar_documento_visto')
  union all select 15, 'gatilho', 'documents_evento_visto',
         (select count(*)::int from pg_trigger where tgname = 'documents_evento_visto' and not tgisinternal)
  union all select 16, 'vista', 'funil_aquisicao',
         (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public' and c.relname = 'funil_aquisicao' and c.relkind = 'v')
)
select ordem, tipo, nome as objecto,
       case when achado = 0 then 'EM FALTA'
            when achado = 1 then 'ok'
            else achado || ' copias - sobrecarga' end as estado
from objecto

union all
select 17, 'tabela', 'colunas de response_attribution',
       (select count(*) from information_schema.columns
        where table_schema = 'public' and table_name = 'response_attribution')::text
       || ' de 11'

-- As tres linhas que decidem o deploy. A aplicacao ja envia `p_attribution`;
-- enquanto a funcao tiver 16 argumentos, o formulario parte em producao.
union all
select 18, 'função', 'ingest_diagnostic_response — quantas versoes',
       (select count(*)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'ingest_diagnostic_response')
union all
select 19, 'função', 'ingest_diagnostic_response — argumentos',
       coalesce((select string_agg(p.pronargs::text, ' e ' order by p.pronargs)
                 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                 where n.nspname = 'public' and p.proname = 'ingest_diagnostic_response'), 'NAO EXISTE')
union all
select 20, 'função', 'ingest_diagnostic_response — tem p_attribution',
       coalesce((select case when bool_or(pg_get_function_identity_arguments(p.oid) like '%p_attribution%')
                             then 'SIM - pode publicar' else 'NAO - nao publicar' end
                 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                 where n.nspname = 'public' and p.proname = 'ingest_diagnostic_response'), 'NAO EXISTE')
-- 0011: a restrição de país aceita os treze mercados. Procura 'ca', o último
-- código acrescentado — se estiver, a restrição é a nova.
union all
select 21, 'restrição', 'organisations — aceita os 13 mercados (0011)',
       case when exists (
         select 1 from pg_constraint
         where conname = 'organisations_country_code_check'
           and pg_get_constraintdef(oid) like '%''ca''%'
       ) then 'ok' else 'EM FALTA - correr aplicar-0011.sql' end
-- 0012: reuniões do Cal.com. As duas tabelas e a função, só executável pela
-- chave de serviço.
union all
select 22, 'função', 'registar_reuniao e tabelas de reuniões (0012)',
       case when to_regclass('public.reunioes') is not null
             and to_regclass('public.reunioes_intencoes') is not null
             and exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                         where n.nspname = 'public' and p.proname = 'registar_reuniao')
             and not has_function_privilege('anon',
                   'public.registar_reuniao(text, text, text, timestamptz, timestamptz, text, text)', 'execute')
            then 'ok' else 'EM FALTA - correr aplicar-0012.sql' end
-- 0013: inquéritos. A tabela de links, a função de ingestão (só executável
-- pela chave de serviço) e a regra nova das respostas (contacto OU link).
union all
select 23, 'função', 'inquéritos: survey_links, ingest_survey_response e regra das respostas (0013)',
       case when to_regclass('public.survey_links') is not null
             and exists (select 1 from pg_constraint where conname = 'responses_contacto_ou_link')
             and exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                         where n.nspname = 'public' and p.proname = 'ingest_survey_response')
             and not has_function_privilege('anon',
                   'public.ingest_survey_response(text, jsonb, text, text, jsonb, text, text, text)', 'execute')
            then 'ok' else 'EM FALTA - correr aplicar-0013.sql' end
-- 0013: as dez funções que a aplicação chama. Conta-as (uma em falta é a
-- causa de um PGRST202) e confirma que a leitura pública continua fechada a
-- `anon`. Se aqui der 10/10 e o site ainda responder PGRST202, falta só
-- recarregar a cache do PostgREST: notify pgrst, 'reload schema';
union all
select 24, 'função', 'inquéritos: as 10 funções chamadas pela aplicação (0013)',
       (select count(distinct p.proname)::text
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public'
          and p.proname in ('obter_inquerito_publico', 'ingest_survey_response',
                            'criar_inquerito', 'guardar_rascunho', 'publicar_versao',
                            'definir_inquerito_activo', 'criar_link', 'revogar_link',
                            'resultados_inquerito', 'registar_exportacao_inquerito'))
       || ' de 10'
       || case when exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                            where n.nspname = 'public' and p.proname = 'obter_inquerito_publico')
                    and has_function_privilege('anon', 'public.obter_inquerito_publico(text)', 'execute')
               then ' - ATENCAO: anon executa a leitura publica' else '' end
-- 0014: limites do Microsoft Forms — a verificação do inquérito aceita 250
-- blocos (200 perguntas + 50 secções).
union all
select 25, 'função', 'inquéritos: 200 perguntas + 50 secções (0014)',
       case when to_regprocedure('public.spec_de_inquerito_valido(jsonb)') is not null
                 and pg_get_functiondef(to_regprocedure('public.spec_de_inquerito_valido(jsonb)')) like '%between 1 and 250%'
                 and pg_get_functiondef(to_regprocedure('public.spec_de_inquerito_valido(jsonb)')) like '%<= 524288%'
            then 'ok' else 'EM FALTA - correr aplicar-0014.sql' end
-- 0015: AGORAMOZ News — tabelas e as funções que a aplicação chama.
union all
select 26, 'função', 'news: artigos, gostos, anúncios e as 13 funções (0015)',
       case when to_regclass('public.news_artigos') is not null
                 and to_regclass('public.news_gostos') is not null
                 and to_regclass('public.news_anuncios') is not null
                 and to_regclass('public.news_anuncio_posicoes') is not null
                 and to_regclass('public.news_anuncio_vistos') is not null
                 and to_regprocedure('public.criar_artigo(text, text, text, text, text, text, jsonb, text, text)') is not null
                 and to_regprocedure('public.guardar_artigo(uuid, integer, text, text, text, text, text, text, text)') is not null
                 and to_regprocedure('public.publicar_artigo(uuid, integer)') is not null
                 and to_regprocedure('public.arquivar_artigo(uuid, integer)') is not null
                 and to_regprocedure('public.guardar_anuncio(uuid, integer, text, text, text, text, text, text, text, timestamptz, timestamptz, integer)') is not null
                 and to_regprocedure('public.definir_anuncio_activo(uuid, boolean)') is not null
                 and to_regprocedure('public.artigos_publicados(text, text, integer, timestamptz)') is not null
                 and to_regprocedure('public.artigo_publicado(text)') is not null
                 and to_regprocedure('public.gostar_artigo(text, text)') is not null
                 and to_regprocedure('public.partilhar_artigo(text, text)') is not null
                 and to_regprocedure('public.anuncios_activos()') is not null
                 and to_regprocedure('public.registar_impressoes(jsonb, text)') is not null
                 and to_regprocedure('public.registar_clique_anuncio(uuid, text, text)') is not null
            then 'ok' else 'EM FALTA - correr aplicar-0015.sql' end
-- O caminho público do News é só da chave de serviço: anon nunca executa.
union all
select 27, 'direitos', 'news: o público não chama as funções nem lê as tabelas (0015)',
       case when to_regprocedure('public.gostar_artigo(text, text)') is null
                 or to_regclass('public.news_anuncio_vistos') is null
                 then 'EM FALTA - correr aplicar-0015.sql'
            -- As 7 funções públicas: só a chave de serviço, nunca anon nem
            -- utilizadores com sessão (esses passam pelas funções de admin).
            when exists (
                   select 1
                     from unnest(array[
                            'public.artigos_publicados(text, text, integer, timestamptz)',
                            'public.artigo_publicado(text)',
                            'public.gostar_artigo(text, text)',
                            'public.partilhar_artigo(text, text)',
                            'public.anuncios_activos()',
                            'public.registar_impressoes(jsonb, text)',
                            'public.registar_clique_anuncio(uuid, text, text)'
                          ]) as f(assinatura)
                     cross join unnest(array['anon', 'authenticated']) as r(papel)
                    where has_function_privilege(r.papel, f.assinatura, 'execute')
                 )
              or exists (
                   select 1
                     from unnest(array['public.news_artigos', 'public.news_gostos', 'public.news_anuncios',
                                       'public.news_anuncio_posicoes', 'public.news_anuncio_vistos']) as t(tabela)
                    where has_table_privilege('anon', t.tabela, 'select')
                       or has_table_privilege('anon', t.tabela, 'insert')
                       or has_table_privilege('authenticated', t.tabela, 'insert')
                       or has_table_privilege('authenticated', t.tabela, 'update')
                       or has_table_privilege('authenticated', t.tabela, 'delete')
                 )
                 then 'ATENCAO - acesso a mais; correr aplicar-0015.sql de novo'
            when not has_function_privilege('service_role', 'public.gostar_artigo(text, text)', 'execute')
                 then 'ATENCAO - a chave de serviço não executa; correr aplicar-0015.sql de novo'
            -- A versão revista da 0015: a regra do destino recusa `//host`.
            when not exists (select 1 from pg_constraint where conname = 'news_anuncios_destino_valido')
                 then 'DESACTUALIZADA - correr aplicar-0015.sql de novo'
            else 'ok' end
-- 0016: as funções do News desistem de um lock em 4 s (não encravam o pool).
union all
select 28, 'prazo', 'news: as funções desistem de esperar por locks (0016)',
       case when to_regprocedure('public.artigos_publicados(text, text, integer, timestamptz)') is null
                 then 'EM FALTA - correr aplicar-0015.sql e depois aplicar-0016.sql'
            when exists (
                   select 1 from pg_proc p
                    where p.oid = to_regprocedure('public.artigos_publicados(text, text, integer, timestamptz)')
                      and 'lock_timeout=4s' = any(coalesce(p.proconfig, '{}'))
                 )
                 then 'ok'
            else 'EM FALTA - correr aplicar-0016.sql' end
-- 0017: Espaço CEnO — tabelas, funções, e o visitante anónimo de fora.
union all
select 29, 'espaço', 'Espaço CEnO: acesso por módulo, tabelas privadas e funções (0017)',
       case when to_regclass('public.acessos_modulo') is null
                 or to_regclass('public.ceno_oportunidades') is null
                 or to_regclass('public.ceno_stakeholders') is null
                 or to_regclass('public.ceno_registos') is null
                 or to_regclass('public.ceno_documentos') is null
                 or to_regclass('public.ceno_oportunidade_stakeholders') is null
                 then 'EM FALTA - correr aplicar-0017-parte1.sql'
            when to_regprocedure('public.guardar_documento_ceno(uuid, smallint, text, text, text)') is null
                 or to_regprocedure('public.mudar_fase_ceno(uuid, integer, text, text, text)') is null
                 or to_regprocedure('public.tem_modulo(text)') is null
                 then 'EM FALTA - correr aplicar-0017-parte2.sql'
            when has_function_privilege('anon', 'public.mudar_fase_ceno(uuid, integer, text, text, text)', 'execute')
                 or not has_function_privilege('authenticated', 'public.tem_modulo(text)', 'execute')
                 or exists (
                   select 1 from pg_class c
                    where c.relnamespace = 'public'::regnamespace
                      and c.relname in ('ceno_stakeholders', 'ceno_oportunidades', 'ceno_oportunidade_stakeholders',
                                        'ceno_registos', 'ceno_documentos', 'acessos_modulo')
                      and (not c.relrowsecurity
                           or has_table_privilege('anon', c.oid, 'select, insert, update, delete')
                           or has_table_privilege('authenticated', c.oid, 'insert, update, delete'))
                 )
                 or not exists (
                   select 1 from pg_proc p
                    where p.oid = to_regprocedure('public.mudar_fase_ceno(uuid, integer, text, text, text)')
                      and 'lock_timeout=4s' = any(coalesce(p.proconfig, '{}'))
                 )
                 or not exists (
                   select 1 from pg_proc p
                    where p.oid = to_regprocedure('public.tem_modulo(text)')
                      and p.prosrc like '%trocar_palavra_passe%'
                 )
                 or not exists (
                   select 1 from pg_policy pol
                    where pol.polrelid = 'public.audit_log'::regclass
                      and pol.polname = 'audit_log_select'
                      and pg_get_expr(pol.polqual, pol.polrelid) like '%ceno%'
                 )
                 then 'ATENCAO - protecção incompleta; correr aplicar-0017-parte1.sql e parte2.sql de novo'
            else 'ok' end
-- 0018: Gabinete do Fundador — módulo `direcao`, tabelas privadas e funções.
union all
select 30, 'gabinete', 'Gabinete do Fundador: módulo direcao, tabelas privadas e funções (0018)',
       case when to_regclass('public.gab_decisoes') is null
                 or to_regclass('public.gab_prioridades') is null
                 or to_regclass('public.gab_projetos') is null
                 or to_regclass('public.gab_tesouraria') is null
                 or to_regclass('public.gab_pessoas') is null
                 or to_regclass('public.gab_alocacoes') is null
                 then 'EM FALTA - correr aplicar-0018-parte1.sql'
            when to_regprocedure('public.guardar_projeto(uuid, integer, text, text, text, text, text, text, text, text, numeric, numeric, numeric, numeric, boolean[], text, text, date, text)') is null
                 or to_regprocedure('public.remover_alocacao(uuid, uuid)') is null
                 then 'EM FALTA - correr aplicar-0018-parte2.sql'
            when exists (
                   -- As sete funções de escrita: nenhuma executável por anon, todas com
                   -- lock_timeout e search_path com pg_catalog primeiro.
                   select 1 from pg_proc p
                    where p.pronamespace = 'public'::regnamespace
                      and p.proname in ('guardar_decisao', 'guardar_prioridade', 'guardar_projeto', 'guardar_movimento',
                                        'guardar_pessoa', 'guardar_alocacao', 'remover_alocacao')
                      and (has_function_privilege('anon', p.oid, 'execute')
                           or not ('lock_timeout=4s' = any(coalesce(p.proconfig, '{}')))
                           or not ('search_path=pg_catalog, public' = any(coalesce(p.proconfig, '{}'))))
                 )
                 or (select count(*) from pg_policy pol
                      where pol.polrelid in (to_regclass('public.gab_decisoes'), to_regclass('public.gab_prioridades'),
                                             to_regclass('public.gab_projetos'), to_regclass('public.gab_tesouraria'),
                                             to_regclass('public.gab_pessoas'), to_regclass('public.gab_alocacoes'))
                        and pol.polcmd = 'r'
                        and pg_get_expr(pol.polqual, pol.polrelid) like '%direcao%') <> 6
                 or exists (
                   select 1 from pg_class c
                    where c.relnamespace = 'public'::regnamespace
                      and c.relname in ('gab_decisoes', 'gab_prioridades', 'gab_projetos', 'gab_tesouraria',
                                        'gab_pessoas', 'gab_alocacoes')
                      and (not c.relrowsecurity
                           or has_table_privilege('anon', c.oid, 'select, insert, update, delete')
                           or has_table_privilege('authenticated', c.oid, 'insert, update, delete'))
                 )
                 or not exists (
                   select 1 from pg_constraint k
                    where k.conrelid = to_regclass('public.acessos_modulo')
                      and k.conname = 'acessos_modulo_modulo_check'
                      and pg_get_constraintdef(k.oid) like '%direcao%'
                 )
                 or not exists (
                   select 1 from pg_policy pol
                    where pol.polrelid = 'public.audit_log'::regclass
                      and pol.polname = 'audit_log_select'
                      and pg_get_expr(pol.polqual, pol.polrelid) like '%gabinete%'
                 )
                 then 'ATENCAO - protecção incompleta; correr aplicar-0018-parte1.sql e parte2.sql de novo'
            else 'ok' end
-- 0019: CRM operacional — próxima acção, valor, motivo de perda, pesquisa.
union all
select 31, 'crm', 'CRM operacional: próxima acção, valor, motivo de perda e pesquisa (0019)',
       case when not exists (
                   select 1 from pg_attribute a
                    where a.attrelid = 'public.deals'::regclass and a.attname = 'proxima_accao' and not a.attisdropped)
                 or not exists (
                   select 1 from pg_attribute a
                    where a.attrelid = 'public.deals'::regclass and a.attname = 'motivo_perda' and not a.attisdropped)
                 or to_regclass('public.crm_oportunidades') is null
                 then 'EM FALTA - correr aplicar-0019-parte1.sql'
            when to_regprocedure('public.marcar_perdida(uuid, text, text)') is null
                 or not exists (
                   select 1 from pg_proc p
                    where p.oid = to_regprocedure('public.mudar_fase_oportunidade(uuid, text, text)')
                      and p.prosrc like '%Para marcar como perdida%')
                 then 'EM FALTA - correr aplicar-0019-parte2.sql'
            when not exists (
                   select 1 from pg_proc p
                    where p.oid = to_regprocedure('public.registar_reuniao(text, text, text, timestamptz, timestamptz, text, text)')
                      and p.prosrc like '%proxima_accao is null%')
                 or not exists (
                   select 1 from pg_proc p
                    where p.oid = to_regprocedure('public.atribuir_oportunidade(uuid, uuid)')
                      and p.prosrc like '%revisao = d.revisao + 1%')
                 or to_regprocedure('public.pesquisar_global(text)') is null
                 or to_regprocedure('public.registar_exportacao_crm(text, integer, jsonb)') is null
                 then 'EM FALTA - correr aplicar-0019-parte3.sql'
            when exists (
                   select 1 from pg_proc p
                    where p.pronamespace = 'public'::regnamespace
                      and p.proname in ('definir_proxima_accao', 'guardar_oportunidade_crm', 'marcar_perdida',
                                        'mudar_fase_oportunidade', 'registar_actividade', 'pesquisar_global',
                                        'registar_exportacao_crm')
                      and has_function_privilege('anon', p.oid, 'execute'))
                 or exists (
                   select 1 from pg_proc p
                    where p.pronamespace = 'public'::regnamespace
                      and p.proname in ('definir_proxima_accao', 'guardar_oportunidade_crm', 'marcar_perdida')
                      and not ('lock_timeout=4s' = any(coalesce(p.proconfig, '{}'))))
                 or has_table_privilege('anon', 'public.crm_oportunidades', 'select')
                 or not coalesce((select 'security_invoker=true' = any(c.reloptions) from pg_class c
                                   where c.oid = to_regclass('public.crm_oportunidades')), false)
                 then 'ATENCAO - protecção incompleta; correr as três partes de aplicar-0019 de novo'
            else 'ok' end
-- 0020: Propostas guardadas, com versões, ligadas ao Pipeline.
union all
select 32, 'propostas', 'Propostas com versões, ligadas ao Pipeline (0020)',
       case when to_regclass('public.propostas') is null
                 or to_regclass('public.propostas_versoes') is null
                 or to_regprocedure('public.guardar_proposta(uuid, integer, uuid, jsonb, text, text)') is null
                 or to_regprocedure('public.mudar_estado_proposta(uuid, integer, text)') is null
                 then 'EM FALTA - correr aplicar-0020.sql'
            when not coalesce((select c.relrowsecurity from pg_class c where c.oid = to_regclass('public.propostas')), false)
                 or not coalesce((select c.relrowsecurity from pg_class c where c.oid = to_regclass('public.propostas_versoes')), false)
                 or has_table_privilege('anon', 'public.propostas', 'select')
                 or has_table_privilege('anon', 'public.propostas_versoes', 'select')
                 or has_table_privilege('authenticated', 'public.propostas', 'insert, update, delete')
                 or has_table_privilege('authenticated', 'public.propostas_versoes', 'insert, update, delete')
                 or has_function_privilege('anon', 'public.guardar_proposta(uuid, integer, uuid, jsonb, text, text)', 'execute')
                 or has_function_privilege('anon', 'public.mudar_estado_proposta(uuid, integer, text)', 'execute')
                 or has_function_privilege('authenticated', 'public.total_da_proposta(jsonb)', 'execute')
                 then 'ATENCAO - protecção incompleta; correr aplicar-0020.sql de novo'
            else 'ok' end
-- 0021: Facturação interna (a fila «A facturar»).
union all
select 33, 'facturacao', 'Facturação interna: a fila «A facturar» (0021)',
       case when to_regclass('public.facturacao') is null
                 or to_regprocedure('public.marcar_facturada(uuid, integer, text, date, numeric, text, text)') is null
                 or to_regprocedure('public.anular_facturacao(uuid, integer, text)') is null
                 or to_regprocedure('public.registar_exportacao_facturacao(integer, jsonb)') is null
                 then 'EM FALTA - correr aplicar-0021.sql'
            when not coalesce((select c.relrowsecurity from pg_class c where c.oid = to_regclass('public.facturacao')), false)
                 or has_table_privilege('anon', 'public.facturacao', 'select')
                 or has_table_privilege('authenticated', 'public.facturacao', 'insert, update, delete')
                 or has_function_privilege('anon', 'public.marcar_facturada(uuid, integer, text, date, numeric, text, text)', 'execute')
                 or has_function_privilege('anon', 'public.anular_facturacao(uuid, integer, text)', 'execute')
                 or to_regclass('public.facturacao_numero_unico') is null
                 then 'ATENCAO - protecção incompleta; correr aplicar-0021.sql de novo'
            else 'ok' end
-- 0022: Cursos AGORAMOZ.
union all
select 34, 'cursos', 'Cursos: gerados das fontes, verificados, publicados (0022)',
       case when to_regclass('public.cursos') is null
                 or to_regprocedure('public.guardar_curso(uuid, integer, jsonb, jsonb)') is null
                 or to_regprocedure('public.mudar_estado_curso(uuid, integer, text)') is null
                 then 'EM FALTA - correr aplicar-0022.sql'
            when not coalesce((select c.relrowsecurity from pg_class c where c.oid = to_regclass('public.cursos')), false)
                 or has_table_privilege('anon', 'public.cursos', 'select')
                 or has_table_privilege('authenticated', 'public.cursos', 'insert, update, delete')
                 or has_function_privilege('anon', 'public.guardar_curso(uuid, integer, jsonb, jsonb)', 'execute')
                 or has_function_privilege('anon', 'public.mudar_estado_curso(uuid, integer, text)', 'execute')
                 or has_function_privilege('authenticated', 'public.validar_curso(jsonb, jsonb)', 'execute')
                 or to_regclass('public.cursos_slug_unico') is null
                 then 'ATENCAO - protecção incompleta; correr aplicar-0022.sql de novo'
            else 'ok' end
-- 0023: News — país afectado, fotografia e análise profunda.
union all
select 35, 'news_profunda', 'News: país, fotografia e análise profunda (0023)',
       case when not exists (select 1 from information_schema.columns
                              where table_schema = 'public' and table_name = 'news_artigos'
                                and column_name = 'analise_profunda')
                 or to_regprocedure('public.definir_pais_artigo(uuid, integer, text)') is null
                 or to_regprocedure('public.definir_imagem_artigo(uuid, integer, text, text, text)') is null
                 or to_regprocedure('public.guardar_profunda_artigo(uuid, integer, jsonb)') is null
                 or not exists (select 1 from storage.buckets where id = 'news-imagens' and public)
                 then 'EM FALTA - correr aplicar-0023.sql'
            when has_function_privilege('anon', 'public.definir_imagem_artigo(uuid, integer, text, text, text)', 'execute')
                 or has_function_privilege('anon', 'public.guardar_profunda_artigo(uuid, integer, jsonb)', 'execute')
                 or has_function_privilege('authenticated', 'public.artigos_publicados(text, text, integer, timestamptz)', 'execute')
                 or not exists (select 1 from pg_policies where schemaname = 'storage' and policyname = 'news_imagens_inserir')
                 then 'ATENCAO - protecção incompleta; correr aplicar-0023.sql de novo'
            else 'ok' end
union all
select 36, 'agentes_accoes', 'Agentes ZABATAINA: propostas e aprovações (0024)',
       case when to_regclass('public.agentes_accoes') is null
                 or to_regprocedure('public.propor_accao_agente(text, text, text, text, text)') is null
                 or to_regprocedure('public.decidir_accao_agente(uuid, text, text)') is null
                 then 'EM FALTA - correr aplicar-0024.sql'
            when has_function_privilege('anon', 'public.decidir_accao_agente(uuid, text, text)', 'execute')
                 or has_table_privilege('anon', 'public.agentes_accoes', 'select')
                 then 'ATENCAO - protecção incompleta; correr aplicar-0024.sql de novo'
            else 'ok' end
union all
select 37, 'agentes_accoes', 'Agentes CODEFORGE e WIE-X: propostas (0025)',
       case when to_regclass('public.agentes_accoes') is null then 'EM FALTA - correr aplicar-0024.sql'
            when not exists (select 1 from pg_constraint
                              where conrelid = 'public.agentes_accoes'::regclass
                                and conname = 'agentes_accoes_agente_check'
                                and pg_get_constraintdef(oid) like '%CF%WX%')
                 then 'EM FALTA - correr aplicar-0025.sql'
            else 'ok' end
union all
select 38, 'arquivo_site', 'Arquivar/repor, apagar rascunhos e textos do site (0026)',
       case when to_regprocedure('public.arquivar_registo(text, uuid, boolean)') is null
                 or to_regprocedure('public.apagar_rascunho(text, uuid)') is null
                 or to_regprocedure('public.guardar_texto_site(text, text, jsonb, boolean)') is null
                 or to_regclass('public.site_textos') is null
                 then 'EM FALTA - correr aplicar-0026.sql'
            when has_function_privilege('anon', 'public.apagar_rascunho(text, uuid)', 'execute')
                 or has_function_privilege('anon', 'public.guardar_texto_site(text, text, jsonb, boolean)', 'execute')
                 then 'ATENCAO - protecção incompleta; correr aplicar-0026.sql de novo'
            else 'ok' end
union all
select 39, 'conflitos', 'Conflito de revisão sem repetição infinita: PT409 em vez de 40001 (0034)',
       case when exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                          where n.nspname = 'public' and p.prosrc like '%errcode = ''40001''%')
                 then 'EM FALTA - correr aplicar-0034.sql'
            else 'ok' end
order by ordem;
