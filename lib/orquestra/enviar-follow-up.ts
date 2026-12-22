import type { SupabaseClient } from '@supabase/supabase-js';
import { serverEnv } from '@/lib/config/env';
import { log } from '@/lib/log/logger';

/**
 * Envio do follow-up depois de um administrador o aprovar na Central.
 *
 * Só corre para propostas do AG-03 (`comunicacao_externa`) cujo alvo é uma
 * oportunidade. O texto do agente traz `{nome}` e `{empresa}`; aqui, já no
 * servidor, troca-se pelos dados reais (decifrados pelo cliente admin) e
 * envia-se pela Resend. Os passos de chamada não se enviam: são para ligar.
 * Idempotente pela chave `follow-up/<id da proposta>`. Os logs nunca levam o
 * endereço nem o nome.
 */

export type ResultadoFollowUp =
  | { readonly enviado: true }
  | { readonly enviado: false; readonly motivo: 'nao-aplicavel' | 'chamada' | 'sem-email' | 'desligado' | 'falhou' };

export interface AccaoAprovada {
  readonly id: string;
  readonly agente: string;
  readonly tipo: string;
  readonly titulo: string;
  readonly descricao: string;
  readonly alvo: string | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Tira «Assunto:» e linhas de comentário do agente; devolve assunto e corpo. */
export function prepararTexto(titulo: string, descricao: string, nome: string, empresa: string): { assunto: string; corpo: string } {
  const primeiro = nome.trim().split(/\s+/)[0] ?? '';
  let texto = descricao.trim();
  let assunto = titulo.replace(/^Follow-up:\s*/i, '').trim();
  const m = texto.match(/^Assunto:\s*(.+)\n+/i);
  if (m) {
    assunto = m[1].trim();
    texto = texto.slice(m[0].length);
  }
  const trocar = (s: string) =>
    s
      .replace(/\{nome\}/g, primeiro || 'olá')
      .replace(/\{empresa\}/g, empresa.trim() || 'a sua empresa')
      .replace(/\[Equip[ae] Comercial\]/gi, 'Equipa AGORAMOZ');
  return { assunto: trocar(assunto) || 'AGORAMOZ', corpo: trocar(texto) };
}

export function eChamada(titulo: string, descricao: string): boolean {
  return /chamada/i.test(titulo) || /^ligar\b/i.test(descricao.trim());
}

export async function enviarFollowUpAprovado(sb: SupabaseClient, a: AccaoAprovada, f: typeof fetch = fetch): Promise<ResultadoFollowUp> {
  if (a.agente !== 'AG-03' || a.tipo !== 'comunicacao_externa' || !a.alvo || !UUID.test(a.alvo)) return { enviado: false, motivo: 'nao-aplicavel' };
  if (eChamada(a.titulo, a.descricao)) return { enviado: false, motivo: 'chamada' };
  const env = serverEnv();
  if (env.EMAIL_LEADS !== 'on' || !env.RESEND_API_KEY) return { enviado: false, motivo: 'desligado' };

  const { data: deal } = await sb.from('deals').select('contact_id, organisation_id').eq('id', a.alvo).is('apagado_em', null).maybeSingle();
  if (!deal?.contact_id) return { enviado: false, motivo: 'sem-email' };
  const { data: c } = await sb.from('contacts').select('name, email').eq('id', deal.contact_id).maybeSingle();
  const email = typeof c?.email === 'string' && c.email.includes('@') ? c.email : null;
  if (!email) return { enviado: false, motivo: 'sem-email' };
  let empresa = '';
  if (deal.organisation_id) {
    const { data: o } = await sb.from('organisations').select('name').eq('id', deal.organisation_id).maybeSingle();
    empresa = typeof o?.name === 'string' ? o.name : '';
  }

  const { assunto, corpo } = prepararTexto(a.titulo, a.descricao, typeof c?.name === 'string' ? c.name : '', empresa);
  try {
    const r = await f('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json', 'idempotency-key': `follow-up/${a.id}` },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [email],
        reply_to: env.EMAIL_REPLY_TO,
        ...(env.EMAIL_BCC_INTERNO ? { bcc: [env.EMAIL_BCC_INTERNO] } : {}),
        subject: assunto,
        text: corpo,
        tags: [{ name: 'tipo', value: 'follow-up' }],
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) {
      log.warn('orquestra.follow-up', { outcome: 'failed', reason: `http_${r.status}` });
      return { enviado: false, motivo: 'falhou' };
    }
  } catch {
    log.warn('orquestra.follow-up', { outcome: 'failed', reason: 'rede' });
    return { enviado: false, motivo: 'falhou' };
  }
  log.info('orquestra.follow-up', { outcome: 'accepted', reason: 'enviado' });
  return { enviado: true };
}
