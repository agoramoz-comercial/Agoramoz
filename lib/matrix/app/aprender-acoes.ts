'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { log } from '@/lib/log/logger';
import { sm2 } from './aprender';
import { esquemaCartao, esquemaEstadoMaterial, esquemaMaterial, esquemaRevisaoCartao, esquemaSessao } from './aprender-validacao';
import { pessoaActual } from './supabase';
import { campos, diaNoFuso, esquemaId } from './validacao';

/** MATRIX-42 — Escritas da Fase 3, com a sessão da pessoa (RLS da 0039). */

const PAGINA = '/matrix/app/aprender';

async function sessao() {
  const a = await pessoaActual();
  if (!a) redirect('/matrix/entrar');
  return { db: a.supabase, hoje: diaNoFuso(new Date(), a.pessoa.fuso) };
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

export async function criarMaterial(fd: FormData) {
  const r = esquemaMaterial.safeParse(campos(fd));
  if (!r.success) invalido('biblioteca');
  const { db } = await sessao();
  const { error } = await db.from('matrix_materiais').insert(r.data);
  terminar(error, 'biblioteca');
}

export async function mudarEstadoMaterial(fd: FormData) {
  const r = esquemaEstadoMaterial.safeParse(campos(fd));
  if (!r.success) invalido('biblioteca');
  const { db } = await sessao();
  const { error } = await db.from('matrix_materiais').update({ estado: r.data.estado }).eq('id', r.data.id);
  terminar(error, 'biblioteca');
}

export async function apagarMaterial(fd: FormData) {
  const r = esquemaId.safeParse(campos(fd));
  if (!r.success) invalido('biblioteca');
  const { db } = await sessao();
  const { error } = await db.from('matrix_materiais').delete().eq('id', r.data.id);
  terminar(error, 'biblioteca');
}

/** Regista uma sessão de hoje e avança o progresso do material (sem passar do total). */
export async function registarSessao(fd: FormData) {
  const r = esquemaSessao.safeParse(campos(fd));
  if (!r.success) invalido('biblioteca');
  const { db, hoje } = await sessao();
  const m = await db.from('matrix_materiais').select('total,feito').eq('id', r.data.material_id).maybeSingle();
  if (m.error || !m.data) terminar(m.error ?? { code: 'nao-encontrado' }, 'biblioteca');
  const { error } = await db.from('matrix_sessoes_estudo').insert({ ...r.data, dia: hoje });
  if (error) terminar(error, 'biblioteca');
  if (r.data.unidades > 0) {
    const feito = Math.min(m.data.total, m.data.feito + r.data.unidades);
    const u = await db
      .from('matrix_materiais')
      .update({ feito, ...(feito >= m.data.total ? { estado: 'concluido' } : { estado: 'a_estudar' }) })
      .eq('id', r.data.material_id);
    terminar(u.error, 'biblioteca');
  }
  terminar(null, 'biblioteca');
}

export async function criarCartao(fd: FormData) {
  const r = esquemaCartao.safeParse(campos(fd));
  if (!r.success) invalido('cartoes');
  const { db, hoje } = await sessao();
  const { error } = await db.from('matrix_cartoes').insert({ ...r.data, proxima: hoje });
  terminar(error, 'cartoes');
}

export async function apagarCartao(fd: FormData) {
  const r = esquemaId.safeParse(campos(fd));
  if (!r.success) invalido('cartoes');
  const { db } = await sessao();
  const { error } = await db.from('matrix_cartoes').delete().eq('id', r.data.id);
  terminar(error, 'cartoes');
}

/** Revê um cartão: o próximo intervalo é calculado aqui (SM-2), não vem do formulário. */
export async function reverCartao(fd: FormData) {
  const r = esquemaRevisaoCartao.safeParse(campos(fd));
  if (!r.success) invalido('revisao');
  const { db, hoje } = await sessao();
  const c = await db.from('matrix_cartoes').select('repeticoes,intervalo,facilidade').eq('id', r.data.id).maybeSingle();
  if (c.error || !c.data) terminar(c.error ?? { code: 'nao-encontrado' }, 'revisao');
  const novo = sm2(c.data, r.data.nota, hoje);
  const { error } = await db
    .from('matrix_cartoes')
    .update({ ...novo, ultima_revisao: new Date().toISOString() })
    .eq('id', r.data.id);
  terminar(error, 'revisao');
}
