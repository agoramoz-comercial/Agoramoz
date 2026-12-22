'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createSessionClient } from '@/lib/auth/client';
import { requireRole } from '@/lib/auth/session';
import { ACCOES_CRM, ARQUIVADOS, hrefVista, RECICLAGEM, TIPOS_CRM, type ImpactoCrm, type VistaCrm } from './crm-gestao';
import { MAXIMO_LOTE, PALAVRA_ELIMINAR } from './diagnosticos-gestao';
import { executar, voltarCom } from './executar';

const ids = z.array(z.string().uuid()).min(1).max(MAXIMO_LOTE);
const pedido = z.object({ tipo: z.enum(TIPOS_CRM), accao: z.enum(ACCOES_CRM), ids });

/** Uma só acção para um ou muitos registos do CRM. O papel volta a ser verificado na RPC. */
export async function gerirCrm(form: FormData): Promise<void> {
  await requireRole(['admin', 'comercial']);
  const tipo = z.enum(TIPOS_CRM).catch('contacts').parse(form.get('tipo'));
  const v = form.get('vista');
  const vista: VistaCrm = v === ARQUIVADOS || v === RECICLAGEM ? v : 'activos';
  const destino = hrefVista(tipo, vista);
  const r = pedido.safeParse({ tipo: form.get('tipo'), accao: form.get('accao'), ids: [...new Set(form.getAll('ids').map(String))] });
  if (!r.success) voltarCom(destino, `Escolha entre 1 e ${MAXIMO_LOTE} registos.`);
  const { accao } = r.data;
  if (accao === 'eliminar' && String(form.get('confirmacao') ?? '').trim() !== PALAVRA_ELIMINAR)
    voltarCom(destino, `Escreva ${PALAVRA_ELIMINAR} para confirmar.`);

  const feito = (await executar('gerir_crm', { p_tabela: tipo, p_ids: r.data.ids, p_accao: accao }, destino, (c) =>
    c === 'PGRST202' || c === '42883' ? 'Falta aplicar a migração 0048 na base de dados.' : undefined,
  )) as { feitos: number; ligados: number; mantidos: number };

  for (const rota of ['/admin', '/admin/inicio', '/admin/painel', '/admin/oportunidades', '/admin/contactos', '/admin/organizacoes', '/admin/diagnosticos'])
    revalidatePath(rota);
  redirect(`${destino}${destino.includes('?') ? '&' : '?'}ok=${accao}.${feito.feitos}.${feito.ligados}.${feito.mantidos}`);
}

/** O que a acção vai afectar, contado na base. `null`: não se conseguiu contar, e o diálogo di-lo. */
export async function impactoCrm(tipo: string, lista: string[]): Promise<ImpactoCrm | null> {
  await requireRole(['admin']);
  const r = z.object({ tipo: z.enum(TIPOS_CRM), ids }).safeParse({ tipo, ids: lista });
  if (!r.success) return null;
  const sb = await createSessionClient();
  const { data, error } = await sb.rpc('impacto_crm', { p_tabela: r.data.tipo, p_ids: r.data.ids });
  return error ? null : (data as ImpactoCrm);
}
