'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireRole } from '@/lib/auth/session';
import { ACCOES_DIAGNOSTICO, CANCELADOS, MAXIMO_LOTE, MOTIVOS_CANCELAR, PALAVRA_ELIMINAR, RECICLAGEM } from './diagnosticos-gestao';
import { executar, voltarCom } from './executar';

const LISTA = '/admin/diagnosticos';
const pedido = z.object({
  accao: z.enum(ACCOES_DIAGNOSTICO),
  ids: z.array(z.string().uuid()).min(1).max(MAXIMO_LOTE),
  motivo: z.enum(Object.keys(MOTIVOS_CANCELAR) as [keyof typeof MOTIVOS_CANCELAR]).nullable(),
});

/** Uma só acção para um ou muitos diagnósticos. O papel volta a ser verificado na RPC. */
export async function gerirDiagnosticos(form: FormData): Promise<void> {
  await requireRole(['admin', 'comercial']);
  const vista = form.get('vista');
  const destino = vista === CANCELADOS || vista === RECICLAGEM ? `${LISTA}?estado=${vista}` : LISTA;
  const r = pedido.safeParse({
    accao: form.get('accao'),
    ids: [...new Set(form.getAll('ids').map(String))],
    motivo: form.get('motivo') || null,
  });
  if (!r.success) voltarCom(destino, `Escolha entre 1 e ${MAXIMO_LOTE} diagnósticos.`);
  const { accao, ids, motivo } = r.data;
  if (accao === 'cancelar' && !motivo) voltarCom(destino, 'Escolha o motivo.');
  if (accao === 'eliminar' && String(form.get('confirmacao') ?? '').trim() !== PALAVRA_ELIMINAR)
    voltarCom(destino, `Escreva ${PALAVRA_ELIMINAR} para confirmar.`);

  const feito = (await executar(
    'gerir_diagnosticos',
    { p_ids: ids, p_accao: accao, p_motivo: accao === 'cancelar' ? motivo : null, p_com_oportunidade: accao === 'apagar' && form.get('oportunidade') === 'sim' },
    destino,
    (c) => (c === 'PGRST202' || c === '42883' ? 'Falta aplicar a migração 0047 na base de dados.' : undefined),
  )) as { feitos: number; oportunidades: number; mantidas: number };

  for (const rota of [LISTA, '/admin', '/admin/inicio', '/admin/painel', '/admin/oportunidades']) revalidatePath(rota);
  redirect(`${destino}${destino.includes('?') ? '&' : '?'}ok=${accao}.${feito.feitos}.${feito.oportunidades}.${feito.mantidas}`);
}
