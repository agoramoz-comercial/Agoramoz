'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireRole } from '@/lib/auth/session';
import { CAMPOS, limparRespostas } from '@/lib/diagnostico-completo/modelo';
import { executar, voltarCom } from './executar';

/** DC-02 — Abrir e preencher o Diagnóstico Completo (admin e comercial; a base volta a verificar). */
const LISTA = '/admin/diagnosticos-completos';

export async function abrirDiagnosticoCompleto(form: FormData): Promise<void> {
  await requireRole(['admin', 'comercial']);
  const r = z
    .object({ encomenda: z.string().uuid().optional().or(z.literal('')), empresa: z.string().trim().max(160).optional() })
    .safeParse(Object.fromEntries(form));
  if (!r.success || (!r.data.encomenda && !r.data.empresa)) voltarCom(LISTA, 'Indique a empresa ou escolha uma compra paga.');
  const id = (await executar('diagnostico_completo_abrir', { p_encomenda: r.data.encomenda || null, p_empresa: r.data.empresa || null }, LISTA, (c) =>
    c === '22023' ? 'Essa compra não está paga.' : undefined,
  )) as string;
  revalidatePath(LISTA);
  redirect(`${LISTA}/${id}`);
}

export async function guardarDiagnosticoCompleto(form: FormData): Promise<void> {
  await requireRole(['admin', 'comercial']);
  const id = z.string().uuid().safeParse(form.get('id'));
  if (!id.success) voltarCom(LISTA, 'Pedido inválido.');
  const destino = `${LISTA}/${id.data}`;
  const bruto: Record<string, unknown> = {};
  for (const c of CAMPOS) bruto[c.id] = form.get(c.id);
  const respostas = limparRespostas(bruto);
  const concluir = form.get('accao') === 'concluir';
  await executar(
    'diagnostico_completo_guardar',
    { p_id: id.data, p_empresa: String(form.get('empresa') ?? ''), p_respostas: respostas, p_concluir: concluir },
    destino,
  );
  revalidatePath(destino);
  redirect(concluir ? `/admin/diagnostico-relatorio/${id.data}` : `${destino}?ok=guardado`);
}
