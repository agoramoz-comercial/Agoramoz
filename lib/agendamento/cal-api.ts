import { z } from 'zod';

/**
 * Cliente mínimo da API v2 do Cal.com (https://cal.com/docs/api-reference/v2).
 * - Listar marcações: GET /v2/bookings, cabeçalho `cal-api-version: 2026-05-01`,
 *   paginação por cursor; filtro `status` (upcoming, past, cancelled, unconfirmed).
 * - Cancelar: POST /v2/bookings/{uid}/cancel, `cal-api-version: 2026-02-25`,
 *   corpo `{ cancellationReason }`.
 * - Reagendar: POST /v2/bookings/{uid}/reschedule, corpo `{ start, reschedulingReason }`
 *   (mesma versão do cancelar; confirmar na primeira chamada real).
 * A chave vai só no servidor (`Authorization: Bearer cal_…`). Nunca se regista
 * o corpo das respostas (traz nomes e e-mails de quem marcou).
 */
export const BASE = 'https://api.cal.com/v2';
export const VERSAO_LISTAR = '2026-05-01';
export const VERSAO_ACCAO = '2026-02-25';

export type ErroCal = 'sem_chave' | 'recusado' | 'nao_encontrado' | 'limite' | 'indisponivel' | 'resposta_invalida';

const marcacao = z.object({
  uid: z.string().min(1).max(200),
  title: z.string().max(300).optional().default(''),
  start: z.string(),
  end: z.string(),
  status: z.string().max(40),
  meetingUrl: z.string().url().nullish(),
  attendees: z.array(z.object({ name: z.string().max(200).optional(), email: z.string().max(254).optional() })).optional().default([]),
});
export type MarcacaoCal = z.infer<typeof marcacao>;

const lista = z.object({
  data: z.array(z.unknown()),
  pagination: z.object({ nextCursor: z.string().nullish(), hasMore: z.boolean().optional() }).partial().optional(),
});

function erroDe(status: number): ErroCal {
  if (status === 401 || status === 403) return 'recusado';
  if (status === 404) return 'nao_encontrado';
  if (status === 429) return 'limite';
  return 'indisponivel';
}

export interface OpcoesCal {
  chave?: string;
  fetch?: typeof fetch;
  tempoMs?: number;
}

async function pedir(
  op: OpcoesCal,
  caminho: string,
  versao: string,
  init?: { method: 'POST'; body: unknown },
): Promise<{ ok: true; json: unknown } | { ok: false; erro: ErroCal }> {
  if (!op.chave) return { ok: false, erro: 'sem_chave' };
  let r: Response;
  try {
    r = await (op.fetch ?? fetch)(`${BASE}${caminho}`, {
      method: init?.method ?? 'GET',
      headers: {
        authorization: `Bearer ${op.chave}`,
        'cal-api-version': versao,
        ...(init ? { 'content-type': 'application/json' } : {}),
      },
      ...(init ? { body: JSON.stringify(init.body) } : {}),
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(op.tempoMs ?? 15_000),
    });
  } catch {
    return { ok: false, erro: 'indisponivel' };
  }
  if (!r.ok) {
    await r.body?.cancel().catch(() => undefined);
    return { ok: false, erro: erroDe(r.status) };
  }
  try {
    return { ok: true, json: await r.json() };
  } catch {
    return { ok: false, erro: 'resposta_invalida' };
  }
}

export type EstadoCal = 'upcoming' | 'past' | 'cancelled' | 'unconfirmed';

export async function listarMarcacoes(
  op: OpcoesCal,
  estado: EstadoCal,
  limite = 50,
): Promise<{ ok: true; marcacoes: MarcacaoCal[] } | { ok: false; erro: ErroCal }> {
  const q = new URLSearchParams({ status: estado, limit: String(Math.min(Math.max(limite, 1), 100)) });
  const r = await pedir(op, `/bookings?${q}`, VERSAO_LISTAR);
  if (!r.ok) return r;
  const l = lista.safeParse(r.json);
  if (!l.success) return { ok: false, erro: 'resposta_invalida' };
  const marcacoes = l.data.data.flatMap((x) => {
    const m = marcacao.safeParse(x);
    return m.success ? [m.data] : [];
  });
  return { ok: true, marcacoes };
}

const UID = /^[A-Za-z0-9_-]{1,200}$/;

export async function cancelarMarcacao(op: OpcoesCal, uid: string, motivo: string) {
  if (!UID.test(uid)) return { ok: false as const, erro: 'nao_encontrado' as ErroCal };
  const r = await pedir(op, `/bookings/${uid}/cancel`, VERSAO_ACCAO, {
    method: 'POST',
    body: { cancellationReason: motivo.slice(0, 500) },
  });
  return r.ok ? { ok: true as const } : r;
}

export async function reagendarMarcacao(op: OpcoesCal, uid: string, inicioIso: string, motivo: string) {
  if (!UID.test(uid) || Number.isNaN(Date.parse(inicioIso))) return { ok: false as const, erro: 'nao_encontrado' as ErroCal };
  const r = await pedir(op, `/bookings/${uid}/reschedule`, VERSAO_ACCAO, {
    method: 'POST',
    body: { start: new Date(inicioIso).toISOString(), reschedulingReason: motivo.slice(0, 500) },
  });
  return r.ok ? { ok: true as const } : r;
}

export const MENSAGEM_CAL: Readonly<Record<ErroCal, string>> = {
  sem_chave: 'Falta a chave da API do Cal.com (CAL_API_KEY na Vercel). A agenda mostra só as reuniões recebidas pelo webhook.',
  recusado: 'O Cal.com recusou a chave. Confirme a CAL_API_KEY.',
  nao_encontrado: 'O Cal.com não encontrou esta marcação.',
  limite: 'Limite de pedidos do Cal.com. Tente daqui a um minuto.',
  indisponivel: 'O Cal.com não respondeu. Tente de novo.',
  resposta_invalida: 'O Cal.com respondeu num formato inesperado.',
};
