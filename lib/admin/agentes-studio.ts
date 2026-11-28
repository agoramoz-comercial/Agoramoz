import { z } from 'zod';
import { log } from '@/lib/log/logger';
import { propostasValidas, type AgenteZ } from './agentes';
import type { ResultadoAgente } from './agentes-ia';

/**
 * AG-MESA-01 — Cliente da «Mesa de especialistas» (app Lovable dos 56
 * agentes). Contrato em docs/AGENTES-STUDIO.md. A chave vai só no cabeçalho,
 * a partir do servidor; o corpo da resposta nunca é registado (pode trazer o
 * pedido). Uma resposta fora do formato conta como falha, não como texto.
 */

/** A interface da Mesa mostrada no separador «Sessão» (o único host permitido em frame-src). */
export const MESA_URL = 'https://agent-department-studio.lovable.app';

/** O código do agente na Mesa: ZABATAINA AG-NN → ZBNN, WIE-X WXNN → WIENN, CODEFORGE igual. */
export function idNaMesa(id: string): string | null {
  let m = /^AG-(\d{2})$/.exec(id);
  if (m) return `ZB${m[1]}`;
  m = /^WX(\d{2})$/.exec(id);
  if (m) return `WIE${m[1]}`;
  if (/^CF\d{2}$/.test(id)) return id;
  return null;
}

/** O inverso, para o que a Mesa devolve ou para ligações vindas dela. */
export function idDaMesa(id: string): string | null {
  let m = /^ZB(\d{2})$/.exec(id);
  if (m) return `AG-${m[1]}`;
  m = /^WIE(\d{2})$/.exec(id);
  if (m) return `WX${m[1]}`;
  if (/^CF\d{2}$/.test(id)) return id;
  return null;
}

const fonteSchema = z.object({
  titulo: z.string().trim().min(1).max(200),
  url: z
    .string()
    .url()
    .refine((u) => u.startsWith('https://'), 'só https'),
});

export const respostaMesaSchema = z.object({
  resposta: z.string().trim().min(1).max(6000),
  fontes: z.array(z.unknown()).max(20).default([]),
  propostas: z.array(z.unknown()).max(10).default([]),
});

export type Fonte = z.infer<typeof fonteSchema>;

export function lerRespostaMesa(bruto: unknown): (ResultadoAgente & { ok: true; fontes: Fonte[] }) | { ok: false; erro: string } {
  const r = respostaMesaSchema.safeParse(bruto);
  if (!r.success) return { ok: false, erro: 'A Mesa de especialistas respondeu fora do formato.' };
  const fontes = r.data.fontes.flatMap((f) => {
    const v = fonteSchema.safeParse(f);
    return v.success ? [v.data] : [];
  });
  const { propostas, retiradas } = propostasValidas(r.data.propostas);
  return { ok: true, resposta: r.data.resposta, propostas, retiradas, fontes };
}

export async function perguntarAMesa(
  opcoes: { url: string; chave: string; fetch?: typeof fetch; tempoMs?: number },
  agente: AgenteZ,
  contexto: string,
  pergunta: string,
): Promise<(ResultadoAgente & { ok: true; fontes: Fonte[] }) | { ok: false; erro: string }> {
  const id = idNaMesa(agente.id);
  if (!id) return { ok: false, erro: 'Este agente não existe na Mesa de especialistas.' };
  const f = opcoes.fetch ?? fetch;
  try {
    const res = await f(opcoes.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${opcoes.chave}` },
      body: JSON.stringify({ agente: id, pergunta, contexto }),
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(opcoes.tempoMs ?? 60_000),
    });
    if (res.status === 401 || res.status === 403) {
      await res.body?.cancel().catch(() => undefined);
      return { ok: false, erro: 'A Mesa recusou a chave (AGENTES_STUDIO_CHAVE).' };
    }
    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      log.warn('agentes.mesa', { outcome: 'failed', reason: `http_${res.status}` });
      return { ok: false, erro: 'A Mesa de especialistas está indisponível neste momento.' };
    }
    let bruto: unknown;
    try {
      bruto = await res.json();
    } catch {
      return { ok: false, erro: 'A Mesa de especialistas respondeu sem JSON válido.' };
    }
    return lerRespostaMesa(bruto);
  } catch (e) {
    const nome = (e as { name?: string } | null)?.name;
    log.warn('agentes.mesa', { outcome: 'failed', reason: nome === 'TimeoutError' || nome === 'AbortError' ? 'timeout' : 'rede' });
    return { ok: false, erro: 'A Mesa de especialistas demorou demasiado ou a rede falhou.' };
  }
}
