'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createSessionClient } from '@/lib/auth/client';
import { requireRole } from '@/lib/auth/session';
import { log } from '@/lib/log/logger';
import { TABELAS_ARQUIVO, TABELAS_RASCUNHO, mensagemErro, podeApagar } from './registos';

type Resultado = { ok: true } | { ok: false; erro: string };

const rota = z.string().regex(/^\/admin(\/[a-z0-9\-/]*)?$/).max(120);

const arquivoSchema = z.object({
  tabela: z.enum(TABELAS_ARQUIVO),
  id: z.string().uuid(),
  arquivar: z.boolean(),
  rota,
});

export async function arquivarRegisto(entrada: unknown): Promise<Resultado> {
  await requireRole(['admin', 'comercial']);
  const r = arquivoSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erro: 'Pedido inválido.' };
  const sb = await createSessionClient();
  const { error } = await sb.rpc('arquivar_registo', { p_tabela: r.data.tabela, p_id: r.data.id, p_arquivar: r.data.arquivar });
  if (error) {
    log.warn('registo.arquivar', { outcome: 'rejected', reason: error.code ?? 'desconhecido', entity: r.data.tabela });
    return { ok: false, erro: mensagemErro(error.code) };
  }
  revalidatePath(r.data.rota);
  return { ok: true };
}

const apagarSchema = z.object({ tabela: z.enum(TABELAS_RASCUNHO), id: z.string().uuid(), rota });

export async function apagarRascunho(entrada: unknown): Promise<Resultado> {
  const sessao = await requireRole(['admin', 'comercial']);
  if (!podeApagar(sessao.papel)) return { ok: false, erro: 'Só um administrador pode apagar.' };
  const r = apagarSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erro: 'Pedido inválido.' };
  const sb = await createSessionClient();
  const { error } = await sb.rpc('apagar_rascunho', { p_tabela: r.data.tabela, p_id: r.data.id });
  if (error) {
    log.warn('registo.apagar', { outcome: 'rejected', reason: error.code ?? 'desconhecido', entity: r.data.tabela });
    return { ok: false, erro: mensagemErro(error.code) };
  }
  revalidatePath(r.data.rota);
  return { ok: true };
}
