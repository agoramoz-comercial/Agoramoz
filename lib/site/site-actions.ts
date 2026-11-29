'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createSessionClient } from '@/lib/auth/client';
import { requireRole } from '@/lib/auth/session';
import { log } from '@/lib/log/logger';
import { mensagemErro } from '@/lib/admin/registos';
import { CHAVES_SITE, LINGUAS_SITE, limparValor, type ChaveSite } from './campos';

const ROTAS: Readonly<Record<ChaveSite, readonly string[]>> = {
  'inicio.hero': ['/', '/en'],
  'solucoes.cabecalho': ['/solucoes', '/en/solucoes'],
};

const schema = z.object({
  chave: z.enum(CHAVES_SITE as [ChaveSite, ...ChaveSite[]]),
  lingua: z.enum(LINGUAS_SITE),
  valor: z.record(z.string(), z.string()),
  publicar: z.boolean(),
});

/** Guarda uma versão nova (rascunho ou publicada). Só admin; tudo no audit_log. */
export async function guardarTextoSite(entrada: unknown): Promise<{ ok: true; versao: number } | { ok: false; erro: string }> {
  await requireRole(['admin']);
  const r = schema.safeParse(entrada);
  if (!r.success) return { ok: false, erro: 'Pedido inválido.' };
  const valor = limparValor(r.data.chave, r.data.valor);
  const sb = await createSessionClient();
  const { data, error } = await sb.rpc('guardar_texto_site', {
    p_chave: r.data.chave,
    p_lingua: r.data.lingua,
    p_valor: valor,
    p_publicar: r.data.publicar,
  });
  if (error) {
    log.warn('site.guardar', { outcome: 'rejected', reason: error.code ?? 'desconhecido' });
    return { ok: false, erro: mensagemErro(error.code) };
  }
  if (r.data.publicar) for (const p of ROTAS[r.data.chave]) revalidatePath(p);
  revalidatePath('/admin/site');
  return { ok: true, versao: Number((data as { versao?: number } | null)?.versao ?? 0) };
}
