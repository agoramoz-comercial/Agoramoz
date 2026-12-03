import { createHmac, hkdfSync, timingSafeEqual } from 'node:crypto';
import { deflateRawSync, inflateRawSync } from 'node:zlib';

/**
 * O link partilhável do documento do Cívico (WhatsApp e LinkedIn no computador).
 *
 * `token = <payload deflate base64url>.<expira em segundos, base36>.<HMAC-SHA256 base64url>`
 *
 * O mesmo padrão de `lib/email/link-pdf.ts`, com uma diferença: o Cívico não
 * guarda consultas, por isso o token transporta o pedido do documento
 * comprimido (a pergunta já sem nomes, a resposta conferida e as referências
 * aos artigos — o texto de lei é sempre relido do corpus). Nada de contactos:
 * a rota recusa-os antes de assinar.
 *
 *  - Não se forja: HMAC com `CIVICO_LINK_SECRET`, que só o servidor tem.
 *  - Expira: 14 dias (410 depois disso).
 */

export const VALIDADE_MS = 14 * 24 * 60 * 60 * 1000;
/** Acima disto o link não cabe com folga numa mensagem; fica só o ficheiro. */
export const MAX_TOKEN = 7_000;
/** Tecto do JSON descomprimido: um token não pode ser uma bomba de descompressão. */
const MAX_JSON = 64 * 1024;

const FORMA = /^([A-Za-z0-9_-]{8,7000})\.([0-9a-z]{1,10})\.([A-Za-z0-9_-]{43})$/;

/**
 * A chave do link do Cívico. `CIVICO_LINK_SECRET` se existir; senão, derivada
 * (HKDF-SHA256, etiqueta própria) de `ENQUADRAMENTO_LINK_SECRET`, que já está na
 * Vercel. Chaves distintas: um token de um serviço nunca vale no outro.
 */
export function segredoDoCivico(env: {
  CIVICO_LINK_SECRET?: string;
  ENQUADRAMENTO_LINK_SECRET?: string;
}): string | undefined {
  if (env.CIVICO_LINK_SECRET) return env.CIVICO_LINK_SECRET;
  if (!env.ENQUADRAMENTO_LINK_SECRET) return undefined;
  return Buffer.from(
    hkdfSync('sha256', env.ENQUADRAMENTO_LINK_SECRET, 'agoramoz', 'agoramoz/civico-documento/v1', 32),
  ).toString('base64url');
}

function assinar(segredo: string, payload: string, exp: string): string {
  return createHmac('sha256', segredo).update(`civico-documento:${payload}.${exp}`, 'utf8').digest('base64url');
}

/** O token, ou `null` se o pedido não couber num link. */
export function tokenDoDocumento(segredo: string, dados: unknown, agora = Date.now()): string | null {
  const payload = deflateRawSync(Buffer.from(JSON.stringify(dados), 'utf8'), { level: 9 }).toString('base64url');
  const exp = Math.floor((agora + VALIDADE_MS) / 1000).toString(36);
  const token = `${payload}.${exp}.${assinar(segredo, payload, exp)}`;
  return token.length <= MAX_TOKEN ? token : null;
}

export type LeituraDocumento =
  | { readonly ok: true; readonly dados: unknown }
  | { readonly ok: false; readonly motivo: 'invalido' | 'expirado' };

export function lerTokenDoDocumento(segredo: string, token: string, agora = Date.now()): LeituraDocumento {
  const m = FORMA.exec(token);
  if (!m) return { ok: false, motivo: 'invalido' };
  const [, payload, exp, sig] = m as unknown as [string, string, string, string];
  const esperado = Buffer.from(assinar(segredo, payload, exp));
  const recebido = Buffer.from(sig);
  if (recebido.length !== esperado.length || !timingSafeEqual(recebido, esperado)) {
    return { ok: false, motivo: 'invalido' };
  }
  if (parseInt(exp, 36) * 1000 < agora) return { ok: false, motivo: 'expirado' };
  try {
    const json = inflateRawSync(Buffer.from(payload, 'base64url'), { maxOutputLength: MAX_JSON }).toString('utf8');
    return { ok: true, dados: JSON.parse(json) };
  } catch {
    return { ok: false, motivo: 'invalido' };
  }
}

export function urlDoDocumento(site: string, token: string): string {
  return new URL(`/api/civico/documento/${token}`, site).toString();
}
