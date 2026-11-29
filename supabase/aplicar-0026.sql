-- APLICAR NO SQL EDITOR DO SUPABASE — projecto nixltrbdplqjadfytryd
-- 0026 numa só parte: arquivar, repor e apagar rascunhos; textos do site
-- Pressupõe a 0006 (exigir_papel) e a 0001 (audit_log) aplicadas.
-- Este ficheiro é a migração 0026 palavra por palavra (um teste garante-o).
-- É repetível: pode correr as vezes que quiser.
-- 1. No GitHub, botão «Copy raw file» (ou Raw, Ctrl+A, Ctrl+C).
-- 2. SQL Editor: consulta NOVA e vazia, colar, Run. Esperado: «Success».
-- 3. Depois, correr o verificar-estado.sql: a linha 38 tem de dizer «ok».
-- ===== fim do cabeçalho: daqui para baixo é a migração 0026, sem alterações =====
-- ============================================================================
-- 0026 — Arquivar, repor e apagar rascunhos; textos do site editáveis
-- ============================================================================
-- 1. `arquivado_em` (opcional) nas tabelas do painel que não tinham saída.
--    Arquivar esconde das listas, mas nada desaparece de relatórios nem do
--    histórico; repor volta a mostrar. Admin e comercial podem arquivar.
-- 2. `apagar_rascunho`: só admin, só rascunhos sem dependências, lista fechada
--    de tabelas. Qualquer dependência (chave estrangeira) recusa o apagamento.
-- 3. `site_textos`: textos da página inicial e das Soluções editáveis no painel,
--    com versões. O público lê só a versão publicada; escreve só o admin.
-- Tudo fica no audit_log. Idempotente: pode correr mais do que uma vez.

do $$
declare
  t text;
begin
  foreach t in array array[
    'organisations', 'contacts', 'diagnostics', 'deals', 'propostas', 'cursos',
    'news_anuncios', 'questionnaires', 'ceno_stakeholders',
    'gab_decisoes', 'gab_prioridades', 'gab_projetos', 'gab_pessoas'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I add column if not exists arquivado_em timestamptz', t);
    end if;
  end loop;
end $$;

create or replace function public.arquivar_registo(p_tabela text, p_id uuid, p_arquivar boolean)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
set lock_timeout = '4s'
as $$
declare
  v_n int;
begin
  perform public.exigir_papel(array['admin', 'comercial']::public.user_role[]);
  if p_tabela not in (
    'organisations', 'contacts', 'diagnostics', 'deals', 'propostas', 'cursos',
    'news_anuncios', 'questionnaires', 'ceno_stakeholders',
    'gab_decisoes', 'gab_prioridades', 'gab_projetos', 'gab_pessoas'
  ) then
    raise exception 'tabela_nao_permitida' using errcode = '22023';
  end if;
  execute format(
    'update public.%I set arquivado_em = case when $1 then now() else null end where id = $2',
    p_tabela
  ) using p_arquivar, p_id;
  get diagnostics v_n = row_count;
  if v_n = 0 then
    raise exception 'nao_encontrado' using errcode = 'P0002';
  end if;
  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id)
  values (auth.uid(), 'user', case when p_arquivar then 'registo.arquivar' else 'registo.repor' end,
          p_tabela, p_id::text);
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.apagar_rascunho(p_tabela text, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
set lock_timeout = '4s'
as $$
declare
  v_rascunho boolean;
begin
  perform public.exigir_papel(array['admin']::public.user_role[]);
  case p_tabela
    when 'news_artigos', 'propostas', 'cursos' then
      execute format('select estado = ''rascunho'' from public.%I where id = $1', p_tabela)
        into v_rascunho using p_id;
    when 'questionnaires' then
      select (q.kind = 'survey'
              and not exists (select 1 from public.questionnaire_versions v
                               where v.questionnaire_id = q.id and v.published_at is not null)
              and not exists (select 1 from public.responses r
                               join public.questionnaire_versions v on v.id = r.questionnaire_version_id
                               where v.questionnaire_id = q.id))
        into v_rascunho
        from public.questionnaires q where q.id = p_id;
    else
      raise exception 'tabela_nao_permitida' using errcode = '22023';
  end case;
  if v_rascunho is null then
    raise exception 'nao_encontrado' using errcode = 'P0002';
  end if;
  if not v_rascunho then
    raise exception 'nao_e_rascunho' using errcode = '22023';
  end if;
  begin
    execute format('delete from public.%I where id = $1', p_tabela) using p_id;
  exception when foreign_key_violation then
    raise exception 'tem_dependencias' using errcode = '23503';
  end;
  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id)
  values (auth.uid(), 'user', 'registo.apagar_rascunho', p_tabela, p_id::text);
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.arquivar_registo(text, uuid, boolean) from public, anon;
revoke all on function public.apagar_rascunho(text, uuid) from public, anon;
grant execute on function public.arquivar_registo(text, uuid, boolean) to authenticated;
grant execute on function public.apagar_rascunho(text, uuid) to authenticated;

-- ---------------------------------------------------------------- textos do site
create table if not exists public.site_textos (
  id bigint generated always as identity primary key,
  chave text not null check (chave ~ '^[a-z0-9_.-]{2,80}$'),
  lingua text not null check (lingua in ('pt', 'en', 'fr', 'es', 'de', 'ar')),
  valor jsonb not null,
  versao int not null check (versao > 0),
  publicado_em timestamptz,
  autor uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (chave, lingua, versao),
  check (pg_column_size(valor) <= 65536)
);
create index if not exists site_textos_publicado_idx
  on public.site_textos (chave, lingua, versao desc) where publicado_em is not null;

alter table public.site_textos enable row level security;
drop policy if exists site_textos_ler_publicado on public.site_textos;
create policy site_textos_ler_publicado on public.site_textos
  for select using (publicado_em is not null);
revoke all on public.site_textos from public, anon, authenticated;
grant select on public.site_textos to anon, authenticated;

create or replace function public.guardar_texto_site(p_chave text, p_lingua text, p_valor jsonb, p_publicar boolean)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
set lock_timeout = '4s'
as $$
declare
  v_versao int;
begin
  perform public.exigir_papel(array['admin']::public.user_role[]);
  if jsonb_typeof(p_valor) <> 'object' then
    raise exception 'valor_invalido' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('site_textos:' || p_chave || ':' || p_lingua));
  select coalesce(max(versao), 0) + 1 into v_versao
    from public.site_textos where chave = p_chave and lingua = p_lingua;
  insert into public.site_textos (chave, lingua, valor, versao, publicado_em, autor)
  values (p_chave, p_lingua, p_valor, v_versao, case when p_publicar then now() end, auth.uid());
  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id)
  values (auth.uid(), 'user', case when p_publicar then 'site.publicar' else 'site.rascunho' end,
          'site_textos', p_chave || ':' || p_lingua || ':' || v_versao);
  return jsonb_build_object('ok', true, 'versao', v_versao);
end;
$$;

revoke all on function public.guardar_texto_site(text, text, jsonb, boolean) from public, anon;
grant execute on function public.guardar_texto_site(text, text, jsonb, boolean) to authenticated;

-- O editor lê todas as versões (rascunhos incluídos) por esta função, só admin.
create or replace function public.versoes_texto_site(p_chave text, p_lingua text)
returns setof public.site_textos
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  perform public.exigir_papel(array['admin']::public.user_role[]);
  return query
    select * from public.site_textos
     where chave = p_chave and lingua = p_lingua
     order by versao desc
     limit 20;
end;
$$;

revoke all on function public.versoes_texto_site(text, text) from public, anon;
grant execute on function public.versoes_texto_site(text, text) to authenticated;
