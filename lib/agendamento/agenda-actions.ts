'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireRole } from '@/lib/auth/session';
import { serverEnv } from '@/lib/config/env';
import { log } from '@/lib/log/logger';
import { cancelarMarcacao, MENSAGEM_CAL, reagendarMarcacao } from './cal-api';

type Resultado = { ok: true } | { ok: false; erro: string };

const base = z.object({ uid: z.string().regex(/^[A-Za-z0-9_-]{1,200}$/), motivo: z.string().trim().min(3).max(500) });

/** Cancelar: admin e comercial; o webhook do Cal actualiza depois a tabela `reunioes`. */
export async function cancelarReuniao(entrada: unknown): Promise<Resultado> {
  await requireRole(['admin', 'comercial']);
  const r = base.safeParse(entrada);
  if (!r.success) return { ok: false, erro: 'Indique o motivo (3 a 500 caracteres).' };
  const res = await cancelarMarcacao({ chave: serverEnv().CAL_API_KEY }, r.data.uid, r.data.motivo);
  if (!res.ok) {
    log.warn('agenda.cancelar', { outcome: 'rejected', reason: res.erro });
    return { ok: false, erro: MENSAGEM_CAL[res.erro] };
  }
  revalidatePath('/admin/agenda');
  return { ok: true };
}

const reagendar = base.extend({ inicio: z.string().refine((v) => !Number.isNaN(Date.parse(v)) && Date.parse(v) > Date.now(), 'no futuro') });

export async function reagendarReuniao(entrada: unknown): Promise<Resultado> {
  await requireRole(['admin', 'comercial']);
  const r = reagendar.safeParse(entrada);
  if (!r.success) return { ok: false, erro: 'Escolha uma data futura e indique o motivo.' };
  const res = await reagendarMarcacao({ chave: serverEnv().CAL_API_KEY }, r.data.uid, r.data.inicio, r.data.motivo);
  if (!res.ok) {
    log.warn('agenda.reagendar', { outcome: 'rejected', reason: res.erro });
    return { ok: false, erro: MENSAGEM_CAL[res.erro] };
  }
  revalidatePath('/admin/agenda');
  return { ok: true };
}
