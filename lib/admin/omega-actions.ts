'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createSessionClient } from '@/lib/auth/client';
import { requireRole } from '@/lib/auth/session';
import { serverEnv } from '@/lib/config/env';
import { log } from '@/lib/log/logger';
import { chaveIdempotencia, type EstadoExecucao } from '@/lib/omega/execucao';
import { INTEGRACOES, verificarIntegracao } from '@/lib/omega/integracoes';
import { correrAgente, planearEquipa } from '@/lib/omega/orquestrador';
import { registoParaSincronizar } from '@/lib/omega/proximo-passo';
import { agenteOmega, paraSincronizar, type SaidaExecucao } from '@/lib/omega/registo-agentes';
import { criarMotorNvidia, type ChamarMotor } from '@/lib/propostas/ia/motor';
import { executar, voltarCom } from './executar';

/**
 * OMX-ACT — As acções do Modo avançado. Só admin (a base volta a verificar).
 * Tudo passa pelas funções da 0046: nada escreve nas tabelas directamente.
 */

const BASE = '/admin/omega';
const UUID = z.string().uuid();

function motorOmega(): ChamarMotor | null {
  const env = serverEnv();
  if (env.AGENTES_ENGINE !== 'nvidia' || !env.NVIDIA_API_KEY) return null;
  return criarMotorNvidia({ chave: env.NVIDIA_API_KEY, modelo: env.NVIDIA_MODEL, baseUrl: env.NVIDIA_BASE_URL, tempoMs: 150_000 });
}

const transitar = (id: string, estado: EstadoExecucao, destino: string, extra: { saida?: unknown; erro?: string; modelo?: string } = {}) =>
  executar(
    'omega_transitar_execucao',
    { p_id: id, p_estado: estado, p_saida: extra.saida ?? null, p_erro: extra.erro ?? null, p_modelo: extra.modelo ?? null, p_uso: null },
    destino,
  );

export async function sincronizarAgentes(): Promise<void> {
  await requireRole(['admin']);
  await executar('omega_sincronizar_agentes', { p_agentes: paraSincronizar() }, `${BASE}/agentes`);
  revalidatePath(BASE, 'layout');
  redirect(`${BASE}/agentes?ok=sincronizados`);
}

export async function sincronizarRegisto(): Promise<void> {
  await requireRole(['admin']);
  await executar('omega_sincronizar_registo', { p_tarefas: registoParaSincronizar() }, `${BASE}/estado`);
  revalidatePath(BASE, 'layout');
  redirect(`${BASE}/estado?ok=sincronizado`);
}

export async function verificarIntegracoes(): Promise<void> {
  await requireRole(['admin']);
  const env = {
    ...serverEnv(),
    LINKEDIN_CLIENT_ID: process.env.LINKEDIN_CLIENT_ID,
    LINKEDIN_CLIENT_SECRET: process.env.LINKEDIN_CLIENT_SECRET,
    VERCEL: process.env.VERCEL,
  };
  const resultados = await Promise.all(INTEGRACOES.map((i) => verificarIntegracao(i.id, env)));
  for (const v of resultados)
    await executar('omega_registar_integracao', { p_id: v.id, p_estado: v.estado, p_diagnostico: v.diagnostico }, `${BASE}/integracoes`);
  revalidatePath(BASE, 'layout');
  redirect(`${BASE}/integracoes?ok=verificadas`);
}

/** Centro de Comando: o orquestrador escolhe a equipa e cria as execuções (sem correr nada). */
export async function planearObjectivo(form: FormData): Promise<void> {
  await requireRole(['admin']);
  const destino = `${BASE}/comando`;
  const r = z
    .object({ objectivo: z.string().trim().min(10).max(2000), contexto: z.string().max(6000).default('') })
    .safeParse({ objectivo: form.get('objectivo'), contexto: form.get('contexto') ?? '' });
  if (!r.success) voltarCom(destino, 'Descreva o objectivo (10 a 2000 caracteres).');
  const dia = new Date().toISOString().slice(0, 10);
  const plano = await planearEquipa(r.data.objectivo, motorOmega());
  if (!plano.equipa.length) voltarCom(destino, 'Nenhum agente executável serve este objectivo.');

  const pai = (await executar(
    'omega_criar_execucao',
    {
      p_agente: 'OX-01',
      p_objectivo: r.data.objectivo,
      p_entrada: {
        objectivo: r.data.objectivo,
        contexto: r.data.contexto,
        equipa: plano.equipa.map((a) => a.id),
        justificacao: plano.justificacao,
        origem: plano.origem,
        recusados: plano.recusados,
      },
      p_idempotency_key: chaveIdempotencia('OX-01', r.data.objectivo, dia),
      p_pai: null,
    },
    destino,
  )) as string;
  for (const a of plano.equipa) {
    await executar(
      'omega_criar_execucao',
      {
        p_agente: a.id,
        p_objectivo: r.data.objectivo,
        p_entrada: { objectivo: r.data.objectivo, contexto: r.data.contexto },
        p_idempotency_key: chaveIdempotencia(`${a.id}:${pai}`, r.data.objectivo, dia),
        p_pai: pai,
      },
      destino,
    );
  }
  log.info('omega.planear', { outcome: 'accepted', reason: `${plano.origem}:${plano.equipa.length}` });
  revalidatePath(BASE, 'layout');
  redirect(`${BASE}/execucoes/${pai}?ok=planeada`);
}

interface LinhaExec {
  id: string;
  agente: string;
  estado: EstadoExecucao;
  objectivo: string;
  entrada: { contexto?: string } | null;
  saida: SaidaExecucao | null;
  pai: string | null;
}

/** Corre uma execução: interna → motor de IA; com acções externas → pede aprovação; nada externo corre aqui. */
export async function correrExecucao(form: FormData): Promise<void> {
  await requireRole(['admin']);
  const id = UUID.safeParse(form.get('id'));
  if (!id.success) voltarCom(`${BASE}/execucoes`, 'Pedido inválido.');
  const destino = `${BASE}/execucoes/${id.data}`;
  const sb = await createSessionClient();
  const { data: e } = await sb.from('omega_execucoes').select('id, agente, estado, objectivo, entrada, saida, pai').eq('id', id.data).single<LinhaExec>();
  if (!e) voltarCom(destino, 'Execução não encontrada.');
  const agente = agenteOmega(e.agente);
  if (!agente) voltarCom(destino, 'Agente desconhecido.');

  // Uma execução cujas acções externas foram aprovadas: o canal ainda não existe, por isso nada é enviado.
  const { data: aprovadas } = await sb.from('omega_aprovacoes').select('id').eq('execucao_id', e.id).eq('estado', 'APROVADA').limit(1);
  if (aprovadas?.length && e.estado === 'QUEUED') {
    await transitar(e.id, 'RUNNING', destino);
    await transitar(e.id, 'BLOCKED', destino, { erro: 'Acção externa aprovada, mas o canal de envio ainda não está implementado no OMEGA. Nada foi enviado.' });
    revalidatePath(BASE, 'layout');
    redirect(`${destino}?ok=bloqueada`);
  }

  const motor = motorOmega();
  if (!motor) voltarCom(destino, 'O motor de IA está desligado (AGENTES_ENGINE=nvidia e NVIDIA_API_KEY). Veja Integrações.');

  let contexto = e.entrada?.contexto ?? '';
  if (e.agente === 'OX-01') {
    const { data: filhos } = await sb.from('omega_execucoes').select('agente, estado, saida').eq('pai', e.id);
    const lista = (filhos ?? []) as { agente: string; estado: EstadoExecucao; saida: SaidaExecucao | null }[];
    if (lista.some((f) => f.estado !== 'SUCCEEDED')) {
      if (e.estado === 'VALIDATED') await transitar(e.id, 'QUEUED', destino);
      if (e.estado === 'VALIDATED' || e.estado === 'QUEUED') await transitar(e.id, 'WAITING_FOR_DEPENDENCY', destino);
      voltarCom(destino, 'O orquestrador consolida quando todos os agentes da equipa tiverem terminado com sucesso.');
    }
    contexto = lista.map((f) => `### ${f.agente}\n${f.saida?.resumo ?? ''}\n- ${(f.saida?.entregaveis ?? []).join('\n- ')}`).join('\n\n');
  }

  if (e.estado === 'VALIDATED' || e.estado === 'WAITING_FOR_DEPENDENCY' || e.estado === 'FAILED' || e.estado === 'BLOCKED')
    await transitar(e.id, 'QUEUED', destino);
  else if (e.estado !== 'QUEUED') voltarCom(destino, 'Esta execução não pode correr no estado actual.');
  await transitar(e.id, 'RUNNING', destino);

  const r = await correrAgente(agente, e.objectivo, contexto, motor);
  if (!r.ok) {
    await transitar(e.id, r.codigo === 'nao_executavel' ? 'BLOCKED' : 'FAILED', destino, { erro: r.erro });
    revalidatePath(BASE, 'layout');
    voltarCom(destino, r.erro);
  }
  const modelo = serverEnv().NVIDIA_MODEL;
  if (r.saida.accoes_externas.length) {
    await transitar(e.id, 'WAITING_FOR_APPROVAL', destino, { saida: r.saida, modelo });
    for (const a of r.saida.accoes_externas)
      await executar(
        'omega_pedir_aprovacao',
        { p_execucao: e.id, p_categoria: a.categoria, p_titulo: a.titulo, p_parametros: { detalhe: a.detalhe, agente: e.agente }, p_horas: 72 },
        destino,
      );
  } else {
    await transitar(e.id, 'SUCCEEDED', destino, { saida: r.saida, modelo });
  }
  revalidatePath(BASE, 'layout');
  redirect(`${destino}?ok=corrida`);
}

export async function cancelarExecucao(form: FormData): Promise<void> {
  await requireRole(['admin']);
  const id = UUID.safeParse(form.get('id'));
  if (!id.success) voltarCom(`${BASE}/execucoes`, 'Pedido inválido.');
  const destino = `${BASE}/execucoes/${id.data}`;
  await transitar(id.data, 'CANCELLED', destino);
  revalidatePath(BASE, 'layout');
  redirect(`${destino}?ok=cancelada`);
}

export async function decidirAprovacao(form: FormData): Promise<void> {
  await requireRole(['admin']);
  const destino = `${BASE}/aprovacoes`;
  const r = z
    .object({ id: UUID, decisao: z.enum(['APROVADA', 'RECUSADA']), motivo: z.string().max(500).default(''), hash: z.string().regex(/^[a-f0-9]{32}$/) })
    .safeParse({ id: form.get('id'), decisao: form.get('decisao'), motivo: form.get('motivo') ?? '', hash: form.get('hash') });
  if (!r.success) voltarCom(destino, 'Pedido inválido.');
  await executar('omega_decidir_aprovacao', { p_id: r.data.id, p_decisao: r.data.decisao, p_motivo: r.data.motivo, p_hash: r.data.hash }, destino);
  revalidatePath(BASE, 'layout');
  redirect(`${destino}?ok=${r.data.decisao === 'APROVADA' ? 'aprovada' : 'recusada'}`);
}
