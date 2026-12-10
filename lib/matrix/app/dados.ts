'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';
import { log } from '@/lib/log/logger';
import { pessoaActual } from './supabase';
import {
  campos,
  diaNoFuso,
  diaPermitido,
  esquemaEstadoObjetivo,
  esquemaHabito,
  esquemaId,
  esquemaObjetivo,
  esquemaRegisto,
  esquemaRevisao,
  esquemaTarefa,
  inicioSemana,
  lerAvaliacao,
  somarDias,
} from './validacao';
import { resumoSemana } from './painel';

/**
 * MATRIX-17 — Escritas do painel. Todas com a sessão da pessoa (RLS da 0035):
 * mesmo com um id adivinhado, a base só deixa mexer no que é seu. Ids e
 * campos passam sempre pela validação antes de chegar à base.
 */

const PAINEL = '/matrix/app';

async function sessao(): Promise<{ supabase: SupabaseClient; fuso: string }> {
  const a = await pessoaActual();
  if (!a) redirect('/matrix/entrar');
  return { supabase: a.supabase, fuso: a.pessoa.fuso };
}

function terminar(error: { code?: string } | null, ancora: string): never {
  if (error) {
    log.warn('matrix.dados', { outcome: 'failed', errorCode: error.code ?? 'erro' });
    redirect(`${PAINEL}?erro=${error.code === '54000' ? 'limite' : 'sistema'}#${ancora}`);
  }
  revalidatePath(PAINEL);
  redirect(`${PAINEL}#${ancora}`);
}

function invalido(ancora: string): never {
  redirect(`${PAINEL}?erro=dados#${ancora}`);
}

export async function criarObjetivo(fd: FormData): Promise<void> {
  const r = esquemaObjetivo.safeParse(campos(fd));
  if (!r.success) invalido('objetivos');
  const { supabase } = await sessao();
  const { error } = await supabase.from('matrix_objetivos').insert(r.data);
  terminar(error, 'objetivos');
}

export async function mudarEstadoObjetivo(fd: FormData): Promise<void> {
  const r = esquemaEstadoObjetivo.safeParse(campos(fd));
  if (!r.success) invalido('objetivos');
  const { supabase } = await sessao();
  const { error } = await supabase.from('matrix_objetivos').update({ estado: r.data.estado }).eq('id', r.data.id);
  terminar(error, 'objetivos');
}

export async function apagarObjetivo(fd: FormData): Promise<void> {
  const r = esquemaId.safeParse(campos(fd));
  if (!r.success) invalido('objetivos');
  const { supabase } = await sessao();
  const { error } = await supabase.from('matrix_objetivos').delete().eq('id', r.data.id);
  terminar(error, 'objetivos');
}

export async function criarTarefa(fd: FormData): Promise<void> {
  const r = esquemaTarefa.safeParse(campos(fd));
  if (!r.success) invalido('hoje');
  const { supabase } = await sessao();
  const { error } = await supabase.from('matrix_tarefas').insert(r.data);
  terminar(error, 'hoje');
}

export async function alternarTarefa(fd: FormData): Promise<void> {
  const r = esquemaId.safeParse(campos(fd));
  if (!r.success) invalido('hoje');
  const feita = fd.get('feita') === '1';
  const { supabase } = await sessao();
  const { error } = await supabase
    .from('matrix_tarefas')
    .update({ feita_em: feita ? null : new Date().toISOString() })
    .eq('id', r.data.id);
  terminar(error, 'hoje');
}

export async function apagarTarefa(fd: FormData): Promise<void> {
  const r = esquemaId.safeParse(campos(fd));
  if (!r.success) invalido('hoje');
  const { supabase } = await sessao();
  const { error } = await supabase.from('matrix_tarefas').delete().eq('id', r.data.id);
  terminar(error, 'hoje');
}

export async function criarHabito(fd: FormData): Promise<void> {
  const r = esquemaHabito.safeParse(campos(fd));
  if (!r.success) invalido('habitos');
  const { supabase } = await sessao();
  const { error } = await supabase.from('matrix_habitos').insert(r.data);
  terminar(error, 'habitos');
}

export async function arquivarHabito(fd: FormData): Promise<void> {
  const r = esquemaId.safeParse(campos(fd));
  if (!r.success) invalido('habitos');
  const { supabase } = await sessao();
  const { error } = await supabase.from('matrix_habitos').update({ activo: false }).eq('id', r.data.id);
  terminar(error, 'habitos');
}

/** Marca ou desmarca um dia (hoje ou os 6 anteriores, no fuso da pessoa). */
export async function alternarRegisto(fd: FormData): Promise<void> {
  const r = esquemaRegisto.safeParse(campos(fd));
  if (!r.success) invalido('habitos');
  const { supabase, fuso } = await sessao();
  if (!diaPermitido(r.data.dia, diaNoFuso(new Date(), fuso))) invalido('habitos');
  const feito = fd.get('feito') === '1';
  const { error } = feito
    ? await supabase.from('matrix_habitos_registos').delete().eq('habito_id', r.data.habito_id).eq('dia', r.data.dia)
    : await supabase.from('matrix_habitos_registos').upsert(r.data, { onConflict: 'habito_id,dia', ignoreDuplicates: true });
  terminar(error, 'habitos');
}

/** Guarda uma autoavaliação nova (o histórico fica; o painel mostra a última). */
export async function guardarAvaliacao(fd: FormData): Promise<void> {
  const a = lerAvaliacao(fd);
  if (!a) invalido('descoberta');
  const { supabase } = await sessao();
  const { error } = await supabase.from('matrix_avaliacoes').insert(a);
  terminar(error, 'descoberta');
}

/**
 * Guarda (ou actualiza) a revisão da semana corrente. Os números da semana são
 * calculados aqui, a partir da base, e não vêm do formulário.
 */
export async function guardarRevisao(fd: FormData): Promise<void> {
  const r = esquemaRevisao.safeParse(campos(fd));
  if (!r.success) invalido('revisao');
  const { supabase, fuso } = await sessao();
  const semana = inicioSemana(diaNoFuso(new Date(), fuso));
  // Um dia de folga para trás cobre qualquer fuso; o filtro fino é no fuso da pessoa.
  const desde = `${somarDias(semana, -1)}T00:00:00Z`;
  const [t, h, g] = await Promise.all([
    supabase.from('matrix_tarefas').select('feita_em').gte('feita_em', desde).limit(5000),
    supabase.from('matrix_habitos').select('vezes_semana,activo').eq('activo', true).limit(100),
    supabase.from('matrix_habitos_registos').select('dia').gte('dia', semana).lte('dia', somarDias(semana, 6)).limit(1000),
  ]);
  const falha = t.error ?? h.error ?? g.error;
  if (falha) terminar(falha, 'revisao');
  const numeros = resumoSemana(
    { tarefas: t.data ?? [], habitos: h.data ?? [], registos: g.data ?? [] },
    semana,
    (iso) => diaNoFuso(new Date(iso), fuso),
  );
  const { error } = await supabase
    .from('matrix_revisoes')
    .upsert({ semana, ...r.data, ...numeros }, { onConflict: 'owner_id,semana' });
  terminar(error, 'revisao');
}
