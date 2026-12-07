import { NextResponse } from 'next/server';
import { z } from 'zod';
import { agentePorId, estadoInicial, TIPOS_ACCAO } from '@/lib/admin/agentes';
import { dbAdmin } from '@/lib/db/client';
import { log } from '@/lib/log/logger';
import { automacaoPorId } from '@/lib/orquestra/catalogo';
import { recusaN8n } from '@/lib/orquestra/n8n-auth';

export const runtime = 'nodejs';

const corpo = z.object({
  automacao: z.string().max(60),
  agente: z.string().regex(/^(AG-\d{2}|CF\d{2}|WX\d{2})$/),
  tipo: z.enum(TIPOS_ACCAO),
  titulo: z.string().trim().min(3).max(140),
  descricao: z.string().trim().max(800).default(''),
  alvo: z.string().max(80).optional(),
});

/**
 * ORQ-API-04 — O n8n regista o resultado de uma automação como proposta de
 * agente na Central (/admin/agentes). Nada é executado aqui: o estado vem do
 * tipo (comunicações, publicações e dinheiro ficam «precisa aprovação») e uma
 * pessoa decide na consola.
 */
export async function POST(req: Request) {
  const recusa = recusaN8n(req);
  if (recusa) return recusa;
  const r = corpo.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ erro: 'pedido inválido' }, { status: 400 });
  const a = automacaoPorId(r.data.automacao);
  const responsaveis = a ? [a.agente, ...a.responsaveis] : [];
  if (!a || !responsaveis.includes(r.data.agente) || !agentePorId(r.data.agente)) {
    return NextResponse.json({ erro: 'automação ou agente desconhecido' }, { status: 400 });
  }
  const sb = dbAdmin();
  if (!sb) return NextResponse.json({ erro: 'base por configurar' }, { status: 503 });
  const estado = estadoInicial(r.data.tipo);
  // Uma proposta por alvo à espera de decisão: o n8n corre todos os dias e não deve repetir.
  if (r.data.alvo) {
    const { data: pendente } = await sb
      .from('agentes_accoes')
      .select('id')
      .eq('agente', r.data.agente)
      .eq('alvo', r.data.alvo)
      .eq('estado', 'precisa_aprovacao')
      .limit(1)
      .maybeSingle();
    if (pendente) return NextResponse.json({ id: pendente.id, estado: 'precisa_aprovacao', repetida: true });
  }
  const { data, error } = await sb
    .from('agentes_accoes')
    .insert({ agente: r.data.agente, tipo: r.data.tipo, titulo: r.data.titulo, descricao: r.data.descricao, alvo: r.data.alvo ?? null, estado })
    .select('id')
    .single();
  if (error || !data) {
    log.warn('orquestra.propor', { outcome: 'failed', reason: error?.code ?? 'desconhecido' });
    return NextResponse.json({ erro: 'não foi possível registar' }, { status: 502 });
  }
  await sb.from('audit_log').insert({
    actor_type: 'ai',
    action: 'agente.propor.n8n',
    entity_type: 'agente_accao',
    entity_id: data.id,
    after: { agente: r.data.agente, tipo: r.data.tipo, estado, automacao: a.id },
  });
  log.info('orquestra.propor', { outcome: 'accepted', reason: a.id });
  return NextResponse.json({ id: data.id, estado });
}
