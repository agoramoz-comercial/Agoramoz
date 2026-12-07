import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { agentePorId } from '@/lib/admin/agentes';
import { contextoSemPessoais } from '@/lib/admin/agentes-areas';
import { perguntarMotor } from '@/lib/admin/agentes-motor';
import { serverEnv } from '@/lib/config/env';
import { log } from '@/lib/log/logger';
import { automacaoPorId, precisaAprovacaoNoFluxo } from '@/lib/orquestra/catalogo';

export const runtime = 'nodejs';
export const maxDuration = 150;

const corpoSchema = z.object({
  automacao: z.string().max(60),
  agente: z.string().max(10),
  pedido: z.string().trim().min(3).max(1200),
  contexto: z.string().max(20_000).default(''),
});

function mesmoSegredo(recebido: string | null, esperado: string): boolean {
  if (!recebido) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * ORQ-API-01 — O n8n chama aqui o agente de uma automação do catálogo. Só
 * responde: não grava nem envia nada. O que sair para fora passa no nó
 * «Aprovação humana» do fluxo. Sem N8N_WEBHOOK_SECRET, a rota não existe.
 */
export async function POST(req: Request) {
  const env = serverEnv();
  if (!env.N8N_WEBHOOK_SECRET) return new NextResponse(null, { status: 404 });
  if (!mesmoSegredo(req.headers.get('x-agoramoz-n8n'), env.N8N_WEBHOOK_SECRET)) return NextResponse.json({ erro: 'não autorizado' }, { status: 401 });
  const r = corpoSchema.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ erro: 'pedido inválido' }, { status: 400 });
  const a = automacaoPorId(r.data.automacao);
  // O agente tem de ser o da automação: a rota não serve para perguntas soltas.
  if (!a || a.agente !== r.data.agente) return NextResponse.json({ erro: 'automação desconhecida' }, { status: 400 });
  const agente = agentePorId(a.agente)!;
  let dados: unknown = r.data.contexto;
  try {
    dados = JSON.parse(r.data.contexto);
  } catch {
    /* texto simples */
  }
  const contexto = contextoSemPessoais(`AUTOMAÇÃO n8n: ${a.nome}`, dados);
  const res = await perguntarMotor(agente, contexto, a.pedido);
  if (!res.ok) {
    log.warn('orquestra.api', { outcome: 'failed', reason: a.id });
    return NextResponse.json({ erro: res.erro }, { status: 502 });
  }
  log.info('orquestra.api', {
    outcome: 'accepted',
    reason: `${a.id}:${res.motor}`,
  });
  return NextResponse.json({
    automacao: a.id,
    agente: agente.id,
    resposta: res.resposta,
    propostas: res.propostas,
    precisaAprovacao: precisaAprovacaoNoFluxo(a.classe),
    motor: res.motor,
  });
}
