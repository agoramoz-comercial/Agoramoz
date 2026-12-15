'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireRole } from '@/lib/auth/session';
import { executar, voltarCom } from './executar';

/** MEM-03 — Fixar e arquivar notas de memória dos agentes (só admin; a base volta a verificar). */
const DESTINO = '/admin/agentes/memoria';
const ID_MEM = /^(\*|AG-\d{2}|CF\d{2}|WX\d{2})$/;

export async function guardarNotaMemoria(form: FormData): Promise<void> {
  await requireRole(['admin']);
  const r = z.object({ agente: z.string().regex(ID_MEM), nota: z.string().trim().min(3).max(500) }).safeParse(Object.fromEntries(form));
  if (!r.success) voltarCom(DESTINO, 'Escolha o agente e escreva a nota (3 a 500 caracteres).');
  await executar('memoria_agente_guardar', { p_agente: r.data.agente, p_nota: r.data.nota }, DESTINO, (c) =>
    c === 'P0001' ? 'Este agente já tem 30 notas. Arquive alguma antes de juntar outra.' : undefined,
  );
  revalidatePath(DESTINO);
  redirect(`${DESTINO}?ok=guardada`);
}

export async function arquivarNotaMemoria(form: FormData): Promise<void> {
  await requireRole(['admin']);
  const id = z.string().uuid().safeParse(form.get('id'));
  if (!id.success) voltarCom(DESTINO, 'Pedido inválido.');
  await executar('memoria_agente_arquivar', { p_id: id.data }, DESTINO);
  revalidatePath(DESTINO);
  redirect(`${DESTINO}?ok=arquivada`);
}
