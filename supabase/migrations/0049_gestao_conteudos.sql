-- ============================================================================
-- 0049 — Arquivar, repor e eliminar rascunhos: Propostas, News e Publicidade
-- ============================================================================
-- 1. `gerir_conteudos`: um ou até 100 registos de cada vez. Arquivar e repor:
--    admin e comercial. Eliminar: só admin, e só o que nunca saiu de casa —
--    propostas nunca enviadas e artigos nunca publicados. Anúncios não se
--    eliminam: os números deles são histórico.
-- 2. Uma proposta arquivada guarda o estado (enviada, aceite…) e volta com ele.
--    Um artigo reposto volta a rascunho: só sai no jornal depois de revisto.
-- 3. Arquivar um anúncio desliga-o, e um anúncio arquivado não se liga.
-- Tudo fica no audit_log. Idempotente: pode correr mais do que uma vez.

set lock_timeout = '4s';

-- ---------------------------------------------------------------- anúncios
create or replace function public.anuncio_arquivado_desligado()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.arquivado_em is not null and new.activo then
    if old.arquivado_em is not null and not old.activo then
      raise exception 'Este anúncio está arquivado. Reponha-o antes de o ligar.' using errcode = '22023';
    end if;
    new.activo := false;
  end if;
  return new;
end;
$$;
revoke all on function public.anuncio_arquivado_desligado() from public, anon, authenticated;

drop trigger if exists news_anuncios_arquivado_desligado on public.news_anuncios;
create trigger news_anuncios_arquivado_desligado before update of arquivado_em, activo on public.news_anuncios
  for each row execute function public.anuncio_arquivado_desligado();
update public.news_anuncios set activo = false where arquivado_em is not null and activo;

-- ---------------------------------------------------------------- protecção
create or replace function public.conteudo_protegido(p_tabela text, p_id uuid)
returns boolean
language sql
stable
set search_path = pg_catalog, public
as $$
  select case p_tabela
    when 'propostas' then
      exists (select 1 from public.propostas p where p.id = p_id and p.estado not in ('rascunho', 'arquivada'))
      or exists (select 1 from public.audit_log a
                  where a.entity_type = 'proposta' and a.entity_id = p_id::text and a.action = 'proposta.estado'
                    and a.after ->> 'estado' in ('enviada', 'aceite', 'recusada'))
    when 'news_artigos' then
      exists (select 1 from public.news_artigos n where n.id = p_id and (n.estado = 'publicado' or n.publicado_em is not null))
    else true
  end;
$$;
revoke all on function public.conteudo_protegido(text, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- acções
create or replace function public.gerir_conteudos(p_tabela text, p_ids uuid[], p_accao text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
set lock_timeout = '4s'
as $$
declare
  v_id uuid;
  v_nome text;
  v_feitos int := 0;
  v_mantidos int := 0;
  v_arquivado text;
  v_onde text;
  v_muda text;
begin
  if p_accao in ('arquivar', 'repor') then
    perform public.exigir_papel(array['admin', 'comercial']::public.user_role[]);
  else
    perform public.exigir_papel(array['admin']::public.user_role[]);
  end if;
  v_arquivado := case p_tabela
    when 'propostas' then '(arquivado_em is not null or estado = ''arquivada'')'
    when 'news_artigos' then '(estado = ''arquivado'')'
    when 'news_anuncios' then '(arquivado_em is not null)'
  end;
  if v_arquivado is null then
    raise exception 'tabela_nao_permitida' using errcode = '22023';
  end if;
  if p_accao = 'eliminar' and p_tabela = 'news_anuncios' then
    raise exception 'Os anúncios não se eliminam. Arquive-os.' using errcode = '22023';
  end if;
  v_onde := case p_accao when 'arquivar' then 'not ' || v_arquivado when 'repor' then v_arquivado when 'eliminar' then 'true' end;
  if v_onde is null then
    raise exception 'Acção desconhecida.' using errcode = '22023';
  end if;
  if coalesce(cardinality(p_ids), 0) not between 1 and 100 then
    raise exception 'Escolha entre 1 e 100 registos.' using errcode = '22023';
  end if;
  v_muda := case
    when p_tabela = 'news_artigos' then case p_accao when 'arquivar' then 'estado = ''arquivado''' else 'estado = ''rascunho''' end
    when p_accao = 'arquivar' then 'arquivado_em = now()'
    when p_tabela = 'propostas' then 'arquivado_em = null, estado = case when estado = ''arquivada'' then ''rascunho'' else estado end'
    else 'arquivado_em = null'
  end;

  -- Só entram os que estão no estado de partida certo; repetir não faz nada.
  for v_id, v_nome in
    execute format('select id, %I from public.%I where id = any($1) and %s order by id for update',
                   case p_tabela when 'propostas' then 'projeto' else 'titulo' end, p_tabela, v_onde) using p_ids
  loop
    if p_accao = 'eliminar' then
      if public.conteudo_protegido(p_tabela, v_id) then
        v_mantidos := v_mantidos + 1;
        continue;
      end if;
      execute format('delete from public.%I where id = $1', p_tabela) using v_id;
    else
      -- A revisão sobe: um editor aberto noutro separador não grava por cima.
      execute format('update public.%I set %s, revisao = revisao + 1 where id = $1', p_tabela, v_muda) using v_id;
    end if;
    v_feitos := v_feitos + 1;
    insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, before)
    values (auth.uid(), 'user',
            case p_tabela when 'propostas' then 'proposta.' || p_accao
                          when 'news_artigos' then 'news.' || p_accao || '_artigo'
                          else 'news.' || p_accao || '_anuncio' end,
            case p_tabela when 'propostas' then 'proposta' when 'news_artigos' then 'news_artigo' else 'news_anuncio' end,
            v_id::text,
            case when p_accao = 'eliminar' then jsonb_build_object('nome', v_nome) end);
  end loop;

  if v_feitos + v_mantidos = 0 then
    raise exception 'Nada para fazer: os registos já mudaram.' using errcode = 'P0002';
  end if;
  return jsonb_build_object('feitos', v_feitos, 'mantidos', v_mantidos);
end;
$$;

-- ---------------------------------------------------------------- o que vai ser afectado
create or replace function public.impacto_conteudos(p_tabela text, p_ids uuid[])
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  perform public.exigir_papel(array['admin', 'comercial']::public.user_role[]);
  if p_tabela not in ('propostas', 'news_artigos', 'news_anuncios') or coalesce(cardinality(p_ids), 0) not between 1 and 100 then
    raise exception 'pedido_invalido' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'protegidos', (select count(*) from unnest(p_ids) i where public.conteudo_protegido(p_tabela, i)),
    'no_ar', case p_tabela
      when 'news_artigos' then (select count(*) from public.news_artigos where id = any(p_ids) and estado = 'publicado')
      when 'news_anuncios' then (select count(*) from public.news_anuncios where id = any(p_ids) and activo)
      else 0 end
  );
end;
$$;

revoke all on function public.gerir_conteudos(text, uuid[], text) from public, anon;
revoke all on function public.impacto_conteudos(text, uuid[]) from public, anon;
grant execute on function public.gerir_conteudos(text, uuid[], text) to authenticated;
grant execute on function public.impacto_conteudos(text, uuid[]) to authenticated;

-- Apagar uma fotografia pela API do Storage exige também poder lê-la.
drop policy if exists news_imagens_ler on storage.objects;
create policy news_imagens_ler on storage.objects for select to authenticated
  using (bucket_id = 'news-imagens' and public.current_role_of(auth.uid()) in ('admin', 'comercial'));

reset lock_timeout;

notify pgrst, 'reload schema';
