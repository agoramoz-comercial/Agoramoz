'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createSessionClient } from '@/lib/auth/client';
import { requireRole } from '@/lib/auth/session';
import { log } from '@/lib/log/logger';
import { BUCKET_IMAGENS } from '@/lib/news/imagem';
import { ACCOES_CONTEUDO, ARQUIVADOS, CONTEUDO, hrefConteudo, TIPOS_CONTEUDO, type ImpactoConteudo } from './conteudos-gestao';
import { MAXIMO_LOTE, PALAVRA_ELIMINAR } from './diagnosticos-gestao';
import { executar, voltarCom } from './executar';

const ids = z.array(z.string().uuid()).min(1).max(MAXIMO_LOTE);
const pedido = z.object({ tipo: z.enum(TIPOS_CONTEUDO), accao: z.enum(ACCOES_CONTEUDO), ids });

/** Uma só acção para um ou muitos conteúdos. O papel e as regras voltam a ser verificados na RPC. */
export async function gerirConteudos(form: FormData): Promise<void> {
  await requireRole(['admin', 'comercial']);
  const tipo = z.enum(TIPOS_CONTEUDO).catch('propostas').parse(form.get('tipo'));
  const destino = hrefConteudo(tipo, form.get('vista') === ARQUIVADOS ? ARQUIVADOS : 'activos');
  const r = pedido.safeParse({ tipo: form.get('tipo'), accao: form.get('accao'), ids: [...new Set(form.getAll('ids').map(String))] });
  if (!r.success) voltarCom(destino, `Escolha entre 1 e ${MAXIMO_LOTE} registos.`);
  const { accao } = r.data;
  if (accao === 'eliminar' && String(form.get('confirmacao') ?? '').trim() !== PALAVRA_ELIMINAR)
    voltarCom(destino, `Escreva ${PALAVRA_ELIMINAR} para confirmar.`);

  // Antes de eliminar: depois já não há como saber que endereços e fotografias eram.
  const sb = await createSessionClient();
  const { data } = tipo === 'news_artigos' ? await sb.from('news_artigos').select('id, slug, imagem_caminho').in('id', r.data.ids) : { data: null };
  const artigos = (data ?? []) as { id: string; slug: string; imagem_caminho: string | null }[];

  const feito = (await executar('gerir_conteudos', { p_tabela: tipo, p_ids: r.data.ids, p_accao: accao }, destino, (c) =>
    c === 'PGRST202' || c === '42883' ? 'Falta aplicar a migração 0049 na base de dados.' : undefined,
  )) as { feitos: number; mantidos: number };

  if (accao === 'eliminar' && artigos.some((a) => a.imagem_caminho)) {
    const { data: ficaram, error } = await sb.from('news_artigos').select('id').in('id', r.data.ids);
    const vivos = new Set((ficaram ?? []).map((x) => x.id as string));
    const fotos = error ? [] : artigos.flatMap((a) => (a.imagem_caminho && !vivos.has(a.id) ? [`${a.imagem_caminho}.webp`, `${a.imagem_caminho}.jpg`] : []));
    // O artigo já saiu: uma fotografia que fique para trás regista-se, não desfaz a acção.
    if (fotos.length > 0) {
      const { data: tiradas, error: falha } = await sb.storage.from(BUCKET_IMAGENS).remove(fotos);
      if (falha || (tiradas?.length ?? 0) < fotos.length) log.warn('news.imagem', { outcome: 'failed', reason: 'apagar' });
    }
  }

  revalidatePath(CONTEUDO[tipo].lista);
  if (tipo !== 'propostas') {
    for (const rota of ['/news', '/en/news', ...artigos.flatMap((a) => [`/news/${a.slug}`, `/en/news/${a.slug}`])]) revalidatePath(rota);
  }
  redirect(`${destino}${destino.includes('?') ? '&' : '?'}ok=${accao}.${feito.feitos}.${feito.mantidos}`);
}

/** O que a acção vai afectar, contado na base. `null`: não se conseguiu contar, e o diálogo di-lo. */
export async function impactoConteudos(tipo: string, lista: string[]): Promise<ImpactoConteudo | null> {
  await requireRole(['admin', 'comercial']);
  const r = z.object({ tipo: z.enum(TIPOS_CONTEUDO), ids }).safeParse({ tipo, ids: lista });
  if (!r.success) return null;
  const sb = await createSessionClient();
  const { data, error } = await sb.rpc('impacto_conteudos', { p_tabela: r.data.tipo, p_ids: r.data.ids });
  return error ? null : (data as ImpactoConteudo);
}
