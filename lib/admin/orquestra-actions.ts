'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createSessionClient } from '@/lib/auth/client';
import { requireRole } from '@/lib/auth/session';
import { SITE_URL } from '@/lib/seo/site';
import { serverEnv } from '@/lib/config/env';
import { log } from '@/lib/log/logger';
import { AUTOMACOES, automacaoPorId, workflowN8n } from '@/lib/orquestra/catalogo';
import { planearOrquestra } from '@/lib/orquestra/motor';
import { criarWorkflowN8n, n8nLigado, type Workflow } from '@/lib/orquestra/n8n';
import type { PlanoOrquestra } from '@/lib/orquestra/plano';
import { criarMotorNvidia } from '@/lib/propostas/ia/motor';
import { podeDecidir } from './agentes';

export type RespostaPlaneamento = { ok: true; plano: PlanoOrquestra; registadas: number; aviso?: string } | { ok: false; erro: string };

/**
 * ORQ-01 — O agente líder cria os subagentes de um objectivo. Cada subagente
 * fica registado como tarefa interna do agente que a recebe (histórico na
 * Central); nada é executado.
 */
export async function planearOrquestracao(entrada: unknown): Promise<RespostaPlaneamento> {
  await requireRole(['admin', 'comercial']);
  const env = serverEnv();
  if (env.AGENTES_ENGINE !== 'nvidia' || !env.NVIDIA_API_KEY)
    return {
      ok: false,
      erro: 'A orquestra precisa do motor NVIDIA (AGENTES_ENGINE=nvidia e NVIDIA_API_KEY na Vercel).',
    };
  const motor = criarMotorNvidia({
    chave: env.NVIDIA_API_KEY,
    modelo: env.NVIDIA_MODEL,
    baseUrl: env.NVIDIA_BASE_URL,
    tempoMs: 150_000,
  });
  const r = await planearOrquestra(entrada, motor);
  if (!r.ok) return r;

  const sb = await createSessionClient();
  let registadas = 0;
  let aviso: string | undefined;
  for (const s of r.plano.subagentes) {
    const { error } = await sb.rpc('propor_accao_agente', {
      p_agente: s.agente,
      p_tipo: 'tarefa_interna',
      p_titulo: `${s.id} · ${s.nome}`.slice(0, 200),
      p_descricao: `${s.tarefa}\nEntrega: ${s.entrega}${s.automacao ? `\nAutomação n8n proposta: ${s.automacao.nome}` : ''}`.slice(0, 2000),
      p_alvo: `orquestra:${r.plano.lider.id}`,
    });
    if (error) {
      aviso = 'O plano não ficou registado no histórico da Central (a tabela das acções não respondeu).';
      log.warn('orquestra.registo', {
        outcome: 'failed',
        reason: error.code ?? 'desconhecido',
      });
      break;
    }
    registadas += 1;
  }
  if (registadas) revalidatePath('/admin/agentes');
  return { ok: true, plano: r.plano, registadas, ...(aviso ? { aviso } : {}) };
}

export type RespostaAutomacao =
  | { ok: true; modo: 'n8n'; id: string; url: string }
  | { ok: true; modo: 'simulado'; workflow: Workflow }
  | { ok: false; erro: string };

const automacaoSchema = z.object({
  id: z.enum(AUTOMACOES.map((a) => a.id) as [string, ...string[]]),
});

/**
 * ORQ-02 — Ligar uma automação ao n8n: só um administrador. O fluxo é criado
 * inactivo; activá-lo faz-se no n8n, depois de configurar a credencial.
 * Sem n8n configurado, devolve o JSON para importar (modo simulado).
 */
export async function prepararAutomacao(entrada: unknown): Promise<RespostaAutomacao> {
  const sessao = await requireRole(['admin', 'comercial']);
  if (!podeDecidir(sessao.papel))
    return {
      ok: false,
      erro: 'Só um administrador pode ligar automações ao n8n.',
    };
  const e = automacaoSchema.safeParse(entrada);
  if (!e.success) return { ok: false, erro: 'Automação desconhecida.' };
  const a = automacaoPorId(e.data.id)!;
  const env = serverEnv();
  const wf = workflowN8n(a, SITE_URL);
  if (!n8nLigado(env)) return { ok: true, modo: 'simulado', workflow: wf };
  const r = await criarWorkflowN8n({ baseUrl: env.N8N_BASE_URL!, chave: env.N8N_API_KEY! }, wf);
  if (!r.ok) return r;
  log.info('orquestra.n8n', { outcome: 'accepted', reason: a.id });
  return { ok: true, modo: 'n8n', id: r.id, url: r.url };
}
