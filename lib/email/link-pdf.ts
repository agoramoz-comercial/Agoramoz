import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * O link «Descarregar o enquadramento (PDF)» do fim do diagnóstico e do
 * botão de WhatsApp.
 *
 * `token = <diagnosticId>.<expira em segundos, base36>.<HMAC-SHA256 base64url>`
 *
 *  - Sem dados pessoais: só o id interno do diagnóstico e a validade.
 *  - Não se forja: o HMAC usa `ENQUADRAMENTO_LINK_SECRET`, que só o servidor tem.
 *  - Expira: 14 dias. Depois disso a rota responde 410 e o PDF continua no e-mail.
 */

export const VALIDADE_MS = 14 * 24 * 60 * 60 * 1000;

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const FORMA = new RegExp(`^(${UUID})\\.([0-9a-z]{1,10})\\.([A-Za-z0-9_-]{43})$`);

function assinar(segredo: string, id: string, exp: string): string {
  return createHmac('sha256', segredo).update(`enquadramento-pdf:${id}.${exp}`, 'utf8').digest('base64url');
}

export function tokenDoPdf(segredo: string, diagnosticId: string, agora = Date.now()): string {
  const exp = Math.floor((agora + VALIDADE_MS) / 1000).toString(36);
  const id = diagnosticId.toLowerCase();
  return `${id}.${exp}.${assinar(segredo, id, exp)}`;
}

export type LeituraToken =
  | { readonly ok: true; readonly diagnosticId: string }
  | { readonly ok: false; readonly motivo: 'invalido' | 'expirado' };

export function lerTokenDoPdf(segredo: string, token: string, agora = Date.now()): LeituraToken {
  const m = FORMA.exec(token);
  if (!m) return { ok: false, motivo: 'invalido' };
  const [, id, exp, sig] = m as unknown as [string, string, string, string];
  const esperado = Buffer.from(assinar(segredo, id, exp));
  const recebido = Buffer.from(sig);
  if (recebido.length !== esperado.length || !timingSafeEqual(recebido, esperado)) {
    return { ok: false, motivo: 'invalido' };
  }
  if (parseInt(exp, 36) * 1000 < agora) return { ok: false, motivo: 'expirado' };
  return { ok: true, diagnosticId: id };
}

export function urlDoPdf(site: string, token: string): string {
  return new URL(`/api/enquadramento/${token}`, site).toString();
}
