'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { log } from '@/lib/log/logger';
import { pessoaActual } from './supabase';
import { campos, diaNoFuso, esquemaId } from './validacao';
import { esquemaCodigo, esquemaDiario, esquemaEspiritual, esquemaPartilha } from './vida-validacao';

/** MATRIX-51 — Escritas da Fase 4, com a sessão da pessoa (RLS e funções da 0040). */

const PAGINA = '/matrix/app/vida';

async function sessao() {
  const a = await pessoaActual();
  if (!a) redirect('/matrix/entrar');
  return { db: a.supabase, hoje: diaNoFuso(new Date(), a.pessoa.fuso) };
}
function terminar(error: { code?: string } | null, ancora: string, extra = ''): never {
  if (error) {
    log.warn('matrix.dados', { outcome: 'failed', errorCode: error.code ?? 'erro' });
    redirect(`${PAGINA}?erro=${error.code === '54000' ? 'limite' : 'sistema'}#${ancora}`);
  }
  revalidatePath(PAGINA);
  redirect(`${PAGINA}${extra}#${ancora}`);
}
function invalido(ancora: string): never {
  redirect(`${PAGINA}?erro=dados#${ancora}`);
}

export async function guardarEspiritual(fd: FormData) {
  const r = esquemaEspiritual.safeParse(campos(fd));
  if (!r.success) invalido('espiritualidade');
  const { db } = await sessao();
  const { error } = await db.from('matrix_espiritual').upsert(r.data, { onConflict: 'owner_id' });
  terminar(error, 'espiritualidade');
}

export async function registarDiario(fd: FormData) {
  const r = esquemaDiario.safeParse(campos(fd));
  if (!r.success) invalido('espiritualidade');
  const { db, hoje } = await sessao();
  const { error } = await db.from('matrix_diario_espiritual').insert({ ...r.data, dia: hoje });
  terminar(error, 'espiritualidade');
}

export async function apagarDiario(fd: FormData) {
  const r = esquemaId.safeParse(campos(fd));
  if (!r.success) invalido('espiritualidade');
  const { db } = await sessao();
  const { error } = await db.from('matrix_diario_espiritual').delete().eq('id', r.data.id);
  terminar(error, 'espiritualidade');
}

/** Cria um convite. O código só aparece uma vez (a base guarda o hash). */
export async function criarConvite() {
  const { db } = await sessao();
  const { data, error } = await db.rpc('matrix_criar_convite');
  if (error || typeof data !== 'string') terminar(error ?? { code: 'sem-codigo' }, 'parceiro');
  revalidatePath(PAGINA);
  redirect(`${PAGINA}?codigo=${encodeURIComponent(data)}#parceiro`);
}

export async function aceitarConvite(fd: FormData) {
  const r = esquemaCodigo.safeParse(campos(fd));
  if (!r.success) redirect(`${PAGINA}?erro=codigo#parceiro`);
  const { db } = await sessao();
  const { data, error } = await db.rpc('matrix_aceitar_convite', { codigo: r.data.codigo });
  if (error) terminar(error, 'parceiro');
  if (data !== true) redirect(`${PAGINA}?erro=codigo#parceiro`);
  terminar(null, 'parceiro');
}

export async function terminarParceria() {
  const { db } = await sessao();
  const { error } = await db.rpc('matrix_terminar_parceria');
  terminar(error, 'parceiro');
}

/** Liga ou desliga a partilha de um objetivo (só o dono, pela RLS da 0035). */
export async function partilharObjetivo(fd: FormData) {
  const r = esquemaPartilha.safeParse(campos(fd));
  if (!r.success) invalido('parceiro');
  const { db } = await sessao();
  const { error } = await db.from('matrix_objetivos').update({ partilhado: r.data.partilhado === '1' }).eq('id', r.data.id);
  terminar(error, 'parceiro');
}
