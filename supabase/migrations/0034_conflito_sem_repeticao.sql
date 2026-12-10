-- ============================================================================
-- 0034 — Conflito de revisão sem repetição infinita (PT409 em vez de 40001)
-- ============================================================================
-- O defeito (10/12/2026, «não aceita publicar cursos»): as funções do admin
-- recusavam uma revisão desactualizada com `errcode = '40001'`. O PostgREST
-- trata 40001 (serialization_failure) como falha passageira e REPETE a
-- transacção sozinho, sem fim: a mesma chamada corria de novo a cada poucos
-- milissegundos, ficava com o curso trancado (`for update`), e o pedido só
-- acabava em 504 ao fim de ~50 s. Bastava um segundo clique em «Publicar»
-- (que chega com a revisão antiga) para encravar o curso; cada clique novo
-- juntava mais uma repetição à fila.
--
-- A correcção: o mesmo conflito, com o código PT409. O PostgREST lê PTxyz
-- como o estado HTTP xyz (aqui 409 Conflict) e devolve-o de imediato, sem
-- repetir. A aplicação traduz PT409 tal como traduzia 40001.
--
-- Reescreve-se cada função que ainda usa 40001 a partir da sua própria
-- definição (pg_get_functiondef): o corpo, os SET e os direitos ficam como
-- estão; só muda o código do erro. É repetível: à segunda vez não encontra
-- nada para mudar.
-- ============================================================================

do $$
declare
  f record;
  def text;
begin
  for f in
    select p.oid
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.prokind = 'f'
       and p.prosrc like '%errcode = ''40001''%'
  loop
    def := replace(pg_get_functiondef(f.oid), 'errcode = ''40001''', 'errcode = ''PT409''');
    execute def;
  end loop;
end
$$;

notify pgrst, 'reload schema';
