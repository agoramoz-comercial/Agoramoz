'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { log } from '@/lib/log/logger';
import { pessoaActual } from './supabase';
import { campos, esquemaId } from './validacao';
import {
  esquemaContaFin,
  esquemaMetaFin,
  esquemaMetaValor,
  esquemaMovimento,
  esquemaOrcamento,
  esquemaSaldoPassivo,
} from './riqueza-validacao';

/** MATRIX-32 — Escritas da Fase 2, todas com a sessão da pessoa (RLS da 0038). */

const PAGINA = '/matrix/app/dinheiro';

async function db() {
  const a = await pessoaActual();
  if (!a) redirect('/matrix/entrar');
  return a.supabase;
}
function terminar(error: { code?: string } | null, ancora: string): never {
  if (error) {
    log.warn('matrix.dados', { outcome: 'failed', errorCode: error.code ?? 'erro' });
    redirect(`${PAGINA}?erro=${error.code === '54000' ? 'limite' : 'sistema'}#${ancora}`);
  }
  revalidatePath(PAGINA);
  redirect(`${PAGINA}#${ancora}`);
}
function invalido(ancora: string): never {
  redirect(`${PAGINA}?erro=dados#${ancora}`);
}

export async function criarContaFin(fd: FormData) {
  const r = esquemaContaFin.safeParse(campos(fd));
  if (!r.success) invalido('contas');
  const { error } = await (await db()).from('matrix_contas_fin').insert(r.data);
  terminar(error, 'contas');
}
export async function actualizarPassivo(fd: FormData) {
  const r = esquemaSaldoPassivo.safeParse(campos(fd));
  if (!r.success) invalido('contas');
  const { error } = await (await db()).from('matrix_contas_fin').update({ saldo_inicial_cent: r.data.saldo }).eq('id', r.data.id).eq('natureza', 'passivo');
  terminar(error, 'contas');
}
export async function arquivarContaFin(fd: FormData) {
  const r = esquemaId.safeParse(campos(fd));
  if (!r.success) invalido('contas');
  const { error } = await (await db()).from('matrix_contas_fin').update({ arquivada: true }).eq('id', r.data.id);
  terminar(error, 'contas');
}
export async function criarMovimento(fd: FormData) {
  const r = esquemaMovimento.safeParse(campos(fd));
  if (!r.success) invalido('movimentos');
  const { error } = await (await db()).from('matrix_movimentos').insert(r.data);
  terminar(error, 'movimentos');
}
export async function apagarMovimento(fd: FormData) {
  const r = esquemaId.safeParse(campos(fd));
  if (!r.success) invalido('movimentos');
  const { error } = await (await db()).from('matrix_movimentos').delete().eq('id', r.data.id);
  terminar(error, 'movimentos');
}
export async function guardarOrcamento(fd: FormData) {
  const r = esquemaOrcamento.safeParse(campos(fd));
  if (!r.success) invalido('orcamentos');
  const { error } = await (await db()).from('matrix_orcamentos').upsert(r.data, { onConflict: 'owner_id,categoria,moeda' });
  terminar(error, 'orcamentos');
}
export async function apagarOrcamento(fd: FormData) {
  const r = esquemaId.safeParse(campos(fd));
  if (!r.success) invalido('orcamentos');
  const { error } = await (await db()).from('matrix_orcamentos').delete().eq('id', r.data.id);
  terminar(error, 'orcamentos');
}
export async function criarMetaFin(fd: FormData) {
  const r = esquemaMetaFin.safeParse(campos(fd));
  if (!r.success) invalido('metas');
  const { error } = await (await db()).from('matrix_metas_fin').insert(r.data);
  terminar(error, 'metas');
}
export async function actualizarMetaFin(fd: FormData) {
  const r = esquemaMetaValor.safeParse(campos(fd));
  if (!r.success) invalido('metas');
  const { error } = await (await db()).from('matrix_metas_fin').update({ actual_cent: r.data.actual }).eq('id', r.data.id);
  terminar(error, 'metas');
}
export async function apagarMetaFin(fd: FormData) {
  const r = esquemaId.safeParse(campos(fd));
  if (!r.success) invalido('metas');
  const { error } = await (await db()).from('matrix_metas_fin').delete().eq('id', r.data.id);
  terminar(error, 'metas');
}
