'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { dbAdmin } from '@/lib/db/client';
import { log } from '@/lib/log/logger';
import { assinaturaValida } from './lembretes';
import { chaveCancelar, desligarLembrete } from './lembretes-servidor';
import { pessoaActual } from './supabase';

/** MATRIX-27 — Ligar ou desligar os lembretes, com a sessão da pessoa (RLS da 0037). */
export async function guardarPreferencias(fd: FormData): Promise<void> {
  const a = await pessoaActual();
  if (!a) redirect('/matrix/entrar');
  const { error } = await a.supabase.from('matrix_preferencias').upsert(
    { lembrete_diario: fd.get('lembrete_diario') === 'on', lembrete_semanal: fd.get('lembrete_semanal') === 'on' },
    { onConflict: 'owner_id' },
  );
  if (error) {
    log.warn('matrix.dados', { outcome: 'failed', errorCode: error.code ?? 'erro' });
    redirect('/matrix/app?erro=sistema#lembretes');
  }
  revalidatePath('/matrix/app');
  redirect('/matrix/app?aviso=lembretes#lembretes');
}

/** Desliga a partir do link do e-mail (sem sessão), depois de um toque. */
export async function cancelarPorLigacao(fd: FormData): Promise<void> {
  const uid = String(fd.get('u') ?? '');
  const tipo = String(fd.get('t') ?? '');
  const chave = chaveCancelar();
  const db = dbAdmin();
  if (!chave || !db || !assinaturaValida(chave, uid, tipo, String(fd.get('s') ?? ''))) redirect('/matrix/cancelar?estado=invalido');
  const ok = await desligarLembrete(db, uid, tipo);
  redirect(`/matrix/cancelar?estado=${ok ? 'feito' : 'erro'}`);
}
