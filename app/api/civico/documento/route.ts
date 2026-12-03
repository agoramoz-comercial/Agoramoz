import { NextResponse } from 'next/server';
import { SITE } from '@/content/site';
import { gerarDocumentoCivico, nomeDoDocumento, prepararDocumento } from '@/lib/civico/documento';
import { segredoDoCivico, tokenDoDocumento, urlDoDocumento } from '@/lib/civico/link-documento';
import { serverEnv } from '@/lib/config/env';
import { lerCorpoLimitado } from '@/lib/http/corpo';
import { clientKey, createMemoryRateLimiter, type RateLimiter } from '@/lib/http/rate-limit';
import { log } from '@/lib/log/logger';

/**
 * O documento descarregável de uma consulta do Cívico (PDF).
 *
 * POST `{ pergunta, resposta, oficial: [{ numero, n }] }` → `application/pdf`.
 *
 * - O texto de lei é relido do corpus; a resposta volta a ser conferida e uma
 *   citação que não esteja no texto oficial faz o pedido ser recusado (422).
 * - Com `CIVICO_LINK_SECRET`, a resposta traz `x-civico-ligacao`: o link
 *   assinado (14 dias) para partilhar por WhatsApp ou LinkedIn no computador.
 * - O limitador é o da consulta (mesma fábrica e mesmos tectos), numa
 *   instância própria: descarregar não gasta consultas.
 * - Nada é guardado, e a pergunta nunca vai para o log.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** A resposta conferida (blocos + fontes + texto) e a pergunta cabem folgadamente. */
const MAX_CORPO = 96 * 1024;

let limiter: RateLimiter | null = null;
function getLimiter(max: number, windowMs: number): RateLimiter {
  limiter ??= createMemoryRateLimiter({ max, windowMs });
  return limiter;
}

const SEM_CACHE = { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow' };

function fail(status: number, motivo: string, headers?: Record<string, string>) {
  return NextResponse.json({ error: 'Não foi possível preparar o documento.', motivo }, { status, headers: { ...SEM_CACHE, ...headers } });
}

export async function POST(request: Request) {
  let env: ReturnType<typeof serverEnv>;
  try {
    env = serverEnv();
  } catch {
    return fail(503, 'config');
  }

  if (!(request.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) return fail(415, 'content-type');

  const veredicto = getLimiter(env.CIVICO_RATE_LIMIT_MAX, env.CIVICO_RATE_LIMIT_WINDOW_MS).check(await clientKey(request));
  if (!veredicto.allowed) {
    const retry = Math.max(1, Math.ceil((veredicto.resetAt - Date.now()) / 1000));
    log.warn('civico.documento', { reason: 'rate-limit', outcome: 'rejected' });
    return fail(429, 'rate-limit', { 'Retry-After': String(retry) });
  }

  const corpo = await lerCorpoLimitado(request, MAX_CORPO);
  if (!corpo.ok) return fail(corpo.motivo === 'grande' ? 413 : 400, `corpo-${corpo.motivo}`);
  let json: unknown;
  try {
    json = JSON.parse(corpo.texto);
  } catch {
    return fail(400, 'json');
  }

  const p = prepararDocumento(json);
  if (!p.ok) {
    log.warn('civico.documento', { reason: p.motivo, outcome: 'rejected' });
    return fail(p.status, p.motivo);
  }

  const data = new Date(Date.now());
  const pdf = await gerarDocumentoCivico(p.doc, { data, site: SITE.url });
  const segredo = segredoDoCivico(env);
  const token = segredo ? tokenDoDocumento(segredo, p.pedido) : null;
  log.info('civico.documento', { artigos: p.doc.oficial.length, bytes: pdf.byteLength, ligacao: Boolean(token), outcome: 'served' });

  return new NextResponse(Buffer.from(pdf), {
    status: 200,
    headers: {
      ...SEM_CACHE,
      'content-type': 'application/pdf',
      'content-disposition': `attachment; filename="${nomeDoDocumento(data)}"`,
      ...(token ? { 'x-civico-ligacao': urlDoDocumento(SITE.url, token) } : {}),
    },
  });
}
