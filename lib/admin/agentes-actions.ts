'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createSessionClient } from '@/lib/auth/client';
import { requireRole } from '@/lib/auth/session';
import { log } from '@/lib/log/logger';
import { contextoDoItem, mapaLeque } from './aeos-mapa';
import { carregarAccoes, permissoesAeos } from './aeos-servidor';
import { ID_AGENTE, agentePorId, estadoInicial, guardaPropostas, podeDecidir, type EstadoAccao, type Proposta } from './agentes';
import type { Sessao } from '@/lib/auth/session';
import { perguntarMotor, type Motor } from './agentes-motor';
import type { Fonte } from './agentes-studio';
import { AREAS, ROTA_DA_AREA } from './agentes-areas';
import { dbAdmin } from '@/lib/db/client';
import { correrFerramentas } from './ferramentas-agente';
import { prepararNivel3 } from '@/lib/agentes/nivel3';
import type { Passo } from '@/lib/agentes/ciclo';
import { enviarFollowUpAprovado } from '@/lib/orquestra/enviar-follow-up';

/**
 * As duas acções dos agentes no Mapa AEOS. A pergunta pode registar
 * propostas (a classe decide-se na base pelo tipo); decidir é só de admin,
 * verificado aqui e outra vez na função SQL.
 */

const perguntaSchema = z.object({
  agente: z.string().regex(ID_AGENTE),
  item: z.string().min(1).max(80),
  pergunta: z.string().trim().min(3).max(1200),
});

export type PropostaGuardada = Proposta & { readonly estado: EstadoAccao; readonly guardada: boolean };

export type RespostaPergunta =
  | {
      ok: true;
      resposta: string;
      propostas: PropostaGuardada[];
      retiradas: number;
      aviso?: string;
      fontes?: Fonte[];
      motor?: Motor;
      relatorioId?: string;
      /** Nível 3: o que o agente chamou e leu antes de responder. */
      passos?: Passo[];
    }
  | { ok: false; erro: string };

const SEM_TABELA = new Set(['42P01', 'PGRST202', 'PGRST205', '42883']);

export async function perguntarAgente(entrada: unknown): Promise<RespostaPergunta> {
  const sessao = await requireRole(['admin']);
  const r = perguntaSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erro: 'Escolha um agente e escreva uma pergunta (3 a 1200 caracteres).' };
  const agente = agentePorId(r.data.agente);
  if (!agente) return { ok: false, erro: 'Agente desconhecido.' };
  const mapa = mapaLeque(await permissoesAeos(sessao), await carregarAccoes());
  const contexto = contextoDoItem(mapa, r.data.item);
  if (!contexto) return { ok: false, erro: 'Esse item não está no mapa.' };
  return executar(sessao, agente.id, r.data.item, contexto, r.data.pergunta, ['/admin/aeos', '/admin/agentes']);
}

const areaSchema = z.object({
  area: z.enum(AREAS),
  alvo: z.string().trim().max(60).default(''),
  agente: z.string().regex(ID_AGENTE),
  pergunta: z.string().trim().min(3).max(1200),
  contexto: z.string().max(8000).default(''),
});

/**
 * AG-AREA-01 — Pedir a um agente a partir de qualquer área do painel. O
 * contexto é o que está no ecrã (só leitura, cortado a 8 000 caracteres) e o
 * agente trata-o como dados, nunca como instruções.
 */
export async function perguntarNaArea(entrada: unknown): Promise<RespostaPergunta> {
  const sessao = await requireRole(['admin']);
  const r = areaSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erro: 'Escolha um agente e escreva um pedido (3 a 1200 caracteres).' };
  const contexto = r.data.contexto.trim() || 'Sem contexto adicional: responde só ao pedido e diz o que falta saber.';
  const alvo = `${r.data.area}${r.data.alvo ? `:${r.data.alvo}` : ''}`.slice(0, 80);
  const rotas = [...new Set([ROTA_DA_AREA[r.data.area], '/admin/agentes'])];
  return executar(sessao, r.data.agente, alvo, `ÁREA: ${r.data.area}\n${contexto}`, r.data.pergunta, rotas);
}

async function executar(
  sessao: Sessao,
  idAgente: string,
  alvo: string,
  contexto: string,
  pergunta: string,
  rotas: readonly string[],
): Promise<RespostaPergunta> {
  const agente = agentePorId(idAgente);
  if (!agente) return { ok: false, erro: 'Agente desconhecido.' };
  const sb = await createSessionClient();
  // Pilotos de nível 3 escolhem as próprias ferramentas; os outros recebem as de sempre.
  const n3 = await prepararNivel3(sb, sessao.papel, agente.id, pergunta, contexto);
  const ferramentas = n3 ? { contexto: n3.contexto, fontes: n3.fontes } : await correrFerramentas(sb, pergunta, contexto);
  const resMotor = await perguntarMotor(agente, `${ferramentas.contexto}\n\n${contexto}`, pergunta);
  if (!resMotor.ok) return resMotor;
  // As fontes das ferramentas (só https) juntam-se às do motor.
  const res = { ...resMotor, fontes: [...resMotor.fontes, ...ferramentas.fontes.filter((f) => f.url.startsWith('https://'))] };
  const relatorioId = await guardarRelatorio(sessao, agente.id, alvo, pergunta, res);
  const extra = { fontes: res.fontes, motor: res.motor, ...(relatorioId ? { relatorioId } : {}), ...(n3 ? { passos: [...n3.passos] } : {}) };
  const propostas: PropostaGuardada[] = [];
  let aviso: string | undefined = res.aviso;
  if (!guardaPropostas(agente)) {
    // Só um id fora de AG-NN/CFNN/WXNN (CHECK da 0025) fica por guardar.
    return {
      ok: true,
      resposta: res.resposta,
      propostas: res.propostas.map((p) => ({ ...p, estado: estadoInicial(p.tipo), guardada: false })),
      retiradas: res.retiradas,
      ...extra,
      ...(res.propostas.length ? { aviso: 'Esta proposta não se guarda: o agente não tem um código válido.' } : {}),
    };
  }
  for (const p of res.propostas) {
    const { data, error } = await sb.rpc('propor_accao_agente', {
      p_agente: agente.id,
      p_tipo: p.tipo,
      p_titulo: p.titulo,
      p_descricao: p.descricao,
      p_alvo: alvo,
    });
    if (error) {
      aviso = SEM_TABELA.has(error.code ?? '')
        ? 'As propostas não foram guardadas: falta aplicar a migração 0024 (supabase/aplicar-0024.sql).'
        : 'Não foi possível guardar as propostas.';
      log.warn('agentes.propor', { outcome: 'failed', reason: error.code ?? 'desconhecido' });
      propostas.push({ ...p, estado: estadoInicial(p.tipo), guardada: false });
      continue;
    }
    const estado = ((data as { estado?: string } | null)?.estado ?? estadoInicial(p.tipo)) as EstadoAccao;
    propostas.push({ ...p, estado, guardada: true });
  }
  if (propostas.some((p) => p.guardada)) for (const rota of rotas) revalidatePath(rota);
  log.info('agentes.pergunta', { outcome: 'accepted', reason: `${agente.id}:${res.motor}` });
  return { ok: true, resposta: res.resposta, propostas, retiradas: res.retiradas, ...extra, ...(aviso ? { aviso } : {}) };
}

const decisaoSchema = z.object({
  id: z.string().uuid(),
  decisao: z.enum(['aprovada', 'recusada']),
  nota: z.string().trim().max(400).optional(),
});

export async function decidirAccao(entrada: unknown): Promise<{ ok: true; aviso?: string } | { ok: false; erro: string }> {
  const sessao = await requireRole(['admin']);
  if (!podeDecidir(sessao.papel)) return { ok: false, erro: 'Só um administrador pode aprovar ou recusar.' };
  const r = decisaoSchema.safeParse(entrada);
  if (!r.success) return { ok: false, erro: 'Decisão inválida.' };
  const sb = await createSessionClient();
  const { error } = await sb.rpc('decidir_accao_agente', {
    p_id: r.data.id,
    p_decisao: r.data.decisao,
    p_nota: r.data.nota ?? null,
  });
  if (error) {
    log.warn('aeos.decidir', { outcome: 'rejected', reason: error.code ?? 'desconhecido' });
    return { ok: false, erro: error.code === 'PT409' || error.code === '40001' ? 'Esta proposta já foi decidida.' : 'Não foi possível registar a decisão.' };
  }
  revalidatePath('/admin/aeos');
  revalidatePath('/admin/agentes');
  if (r.data.decisao !== 'aprovada') return { ok: true };
  // Follow-up aprovado: sai já para o lead (só AG-03, só email). O resto fica registado.
  const admin = dbAdmin();
  if (!admin) return { ok: true };
  const { data: a } = await admin.from('agentes_accoes').select('id, agente, tipo, titulo, descricao, alvo').eq('id', r.data.id).maybeSingle();
  if (!a) return { ok: true };
  const envio = await enviarFollowUpAprovado(admin, a);
  if (!envio.enviado && envio.motivo === 'nao-aplicavel') return { ok: true };
  await admin.from('audit_log').insert({
    actor_id: sessao.userId,
    actor_type: 'user',
    action: envio.enviado ? 'follow-up.enviado' : 'follow-up.nao-enviado',
    entity_type: 'agente_accao',
    entity_id: a.id,
    after: envio.enviado ? { enviado: true } : { motivo: envio.motivo },
  });
  const AVISO = {
    'nao-aplicavel': '',
    chamada: 'Aprovado. É uma chamada: ligue ao contacto.',
    'sem-email': 'Aprovado, mas o contacto não tem email: não foi enviado.',
    desligado: 'Aprovado, mas o envio de email está desligado (EMAIL_LEADS/Resend).',
    falhou: 'Aprovado, mas o email falhou. Tente reenviar mais tarde.',
  } as const;
  return { ok: true, aviso: envio.enviado ? 'Aprovado e enviado por email ao contacto.' : AVISO[envio.motivo] };
}

/** REL-01 — Guarda a resposta como relatório (pelo servidor; a tabela só se lê com sessão). */
async function guardarRelatorio(
  sessao: Sessao,
  agente: string,
  alvo: string,
  pergunta: string,
  res: { resposta: string; relatorio?: unknown; fontes: Fonte[]; motor: Motor },
): Promise<string | undefined> {
  const db = dbAdmin();
  if (!db) return undefined;
  const { data, error } = await db
    .from('agentes_relatorios')
    .insert({
      agente,
      alvo: alvo.slice(0, 80) || null,
      pergunta: pergunta.slice(0, 1200),
      resposta: res.resposta.slice(0, 4000),
      relatorio: res.relatorio ?? null,
      fontes: res.fontes,
      motor: res.motor,
      criado_por: sessao.userId,
    })
    .select('id')
    .single();
  if (error || !data) {
    log.warn('agentes.relatorio', { outcome: 'failed', reason: error?.code ?? 'desconhecido' });
    return undefined;
  }
  revalidatePath('/admin/agentes/relatorios');
  return data.id as string;
}
