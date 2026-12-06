import { serverEnv } from '@/lib/config/env';
import type { LeadInput } from '@/lib/forms/lead-schema';
import { log } from '@/lib/log/logger';
import { SITE } from '@/content/site';

/**
 * Alerta interno: avisa a equipa, por e-mail e por WhatsApp, de que entrou um
 * pedido de diagnóstico novo (T02 do Relatório 01).
 *
 * Corre DEPOIS da resposta ao browser (`after()` na rota): nunca atrasa nem
 * faz falhar o formulário, e a falha de um canal não impede o outro.
 *
 * - `ALERTA_LEADS=off` → nada é enviado.
 * - E-mail: Resend (a mesma chave do enquadramento), para `ALERTA_EMAIL_PARA`.
 *   Idempotente por `alerta/<diagnóstico>`.
 * - WhatsApp: API oficial do WhatsApp Business (Meta Cloud API), com um
 *   modelo aprovado — uma mensagem iniciada pela empresa só é entregue com
 *   modelo. Sem token, número de envio ou destino, o canal fica desligado e
 *   regista o motivo.
 * - Os logs NUNCA levam o nome, o e-mail, o telefone nem a empresa.
 */

export type Canal = 'email' | 'whatsapp';
export type ResultadoCanal =
  | { readonly canal: Canal; readonly enviado: true }
  | { readonly canal: Canal; readonly enviado: false; readonly motivo: 'desligado' | 'sem-configuracao' | 'falhou' };

const URL_RESEND = 'https://api.resend.com/emails';
const URL_META = (phoneNumberId: string) => `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`;
const LIMITE_MS = 10_000;

export interface PedidoAlerta {
  readonly input: LeadInput;
  readonly diagnosticId: string;
  readonly correlationId: string;
  /** Injectável nos testes. */
  readonly fetcher?: typeof fetch;
}

/** Ligação para o pedido na consola. */
export function ligacaoConsola(diagnosticId: string): string {
  return `${SITE.url}/admin/diagnosticos/${encodeURIComponent(diagnosticId)}`;
}

/** Ligação para responder ao cliente no WhatsApp, com a mensagem pronta. */
export function ligacaoResponder(input: Pick<LeadInput, 'phone' | 'name' | 'idioma'>): string | null {
  const numero = input.phone.replace(/\D/g, '');
  if (numero.length < 8) return null;
  const primeiro = input.name.trim().split(/\s+/)[0] ?? '';
  const texto =
    input.idioma === 'en'
      ? `Hello ${primeiro}, this is AGORAMOZ. We have received your diagnostic request and would like to schedule a short call.`
      : `Olá ${primeiro}, fala a AGORAMOZ. Recebemos o seu pedido de diagnóstico e gostaríamos de marcar uma conversa curta.`;
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}

/** Linhas do resumo (rótulo, valor), comuns ao e-mail. */
export function resumo(input: LeadInput): ReadonlyArray<readonly [string, string]> {
  return [
    ['Nome', input.name],
    ['Empresa', input.company],
    ['E-mail', input.workEmail],
    ['Telefone', input.phone],
    ['País', input.country],
    ['Setor', input.sector],
    ['Dimensão', input.companySize],
    ['Prazo de decisão', input.decisionTimeframe],
    ['Papel', input.decisionRole],
    ['Faixa de investimento', input.investmentBand],
    ['Processos', input.processToImprove.join(', ')],
    ['Impacto', input.problemImpact || '—'],
  ];
}

export function emailDoAlerta(input: LeadInput, diagnosticId: string) {
  const consola = ligacaoConsola(diagnosticId);
  const responder = ligacaoResponder(input);
  const linhas = resumo(input);
  const subject = `Novo pedido de diagnóstico: ${input.company} (${input.sector})`;
  const text = [
    'Entrou um pedido de diagnóstico novo. Responder em menos de 15 minutos.',
    '',
    ...linhas.map(([k, v]) => `${k}: ${v}`),
    '',
    `Abrir na consola: ${consola}`,
    ...(responder ? [`Responder no WhatsApp: ${responder}`] : []),
  ].join('\n');
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#0a0a0b">
<p><strong>Entrou um pedido de diagnóstico novo.</strong> Responder em menos de 15 minutos.</p>
<table cellpadding="4" style="border-collapse:collapse">${linhas
    .map(([k, v]) => `<tr><td style="color:#55555c;vertical-align:top">${esc(k)}</td><td>${esc(v)}</td></tr>`)
    .join('')}</table>
<p><a href="${esc(consola)}">Abrir na consola</a>${
    responder ? ` · <a href="${esc(responder)}">Responder no WhatsApp</a>` : ''
  }</p></div>`;
  return { subject, text, html };
}

async function porEmail(p: PedidoAlerta): Promise<ResultadoCanal> {
  const env = serverEnv();
  const base = { correlationId: p.correlationId, entityType: 'diagnostic', entityId: p.diagnosticId, canal: 'email' };
  if (!env.RESEND_API_KEY || !env.ALERTA_EMAIL_PARA) {
    log.warn('alerta.lead', { ...base, reason: 'sem RESEND_API_KEY ou destino', outcome: 'skipped' });
    return { canal: 'email', enviado: false, motivo: 'sem-configuracao' };
  }
  const inicio = Date.now();
  try {
    const conteudo = emailDoAlerta(p.input, p.diagnosticId);
    const r = await (p.fetcher ?? fetch)(URL_RESEND, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${env.RESEND_API_KEY}`,
        'content-type': 'application/json',
        'idempotency-key': `alerta/${p.diagnosticId}`,
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [env.ALERTA_EMAIL_PARA],
        reply_to: p.input.workEmail,
        ...conteudo,
        tags: [{ name: 'tipo', value: 'alerta-lead' }],
      }),
      signal: AbortSignal.timeout(LIMITE_MS),
    });
    if (!r.ok) {
      log.error('alerta.lead', { ...base, status: r.status, errorCode: `http_${r.status}`, durationMs: Date.now() - inicio, outcome: 'failed' });
      return { canal: 'email', enviado: false, motivo: 'falhou' };
    }
    log.info('alerta.lead', { ...base, status: r.status, durationMs: Date.now() - inicio, outcome: 'sent' });
    return { canal: 'email', enviado: true };
  } catch (erro) {
    log.error('alerta.lead', { ...base, errorCode: (erro as { name?: string }).name ?? 'erro', durationMs: Date.now() - inicio, outcome: 'failed' });
    return { canal: 'email', enviado: false, motivo: 'falhou' };
  }
}

/** Corpo do modelo: {{1}} empresa, {{2}} setor, {{3}} país, {{4}} ligação da consola. */
export function corpoWhatsapp(input: LeadInput, diagnosticId: string, para: string, modelo: string, lingua: string) {
  const texto = (s: string) => ({ type: 'text', text: s.slice(0, 200) });
  return {
    messaging_product: 'whatsapp',
    to: para.replace(/\D/g, ''),
    type: 'template',
    template: {
      name: modelo,
      language: { code: lingua },
      components: [
        {
          type: 'body',
          parameters: [texto(input.company), texto(input.sector), texto(input.country), texto(ligacaoConsola(diagnosticId))],
        },
      ],
    },
  };
}

async function porWhatsapp(p: PedidoAlerta): Promise<ResultadoCanal> {
  const env = serverEnv();
  const base = { correlationId: p.correlationId, entityType: 'diagnostic', entityId: p.diagnosticId, canal: 'whatsapp' };
  if (!env.WHATSAPP_CLOUD_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID || !env.ALERTA_WHATSAPP_PARA) {
    log.warn('alerta.lead', { ...base, reason: 'WhatsApp Cloud API por configurar', outcome: 'skipped' });
    return { canal: 'whatsapp', enviado: false, motivo: 'sem-configuracao' };
  }
  const inicio = Date.now();
  try {
    const r = await (p.fetcher ?? fetch)(URL_META(env.WHATSAPP_PHONE_NUMBER_ID), {
      method: 'POST',
      headers: { authorization: `Bearer ${env.WHATSAPP_CLOUD_TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify(
        corpoWhatsapp(p.input, p.diagnosticId, env.ALERTA_WHATSAPP_PARA, env.ALERTA_WHATSAPP_MODELO, env.ALERTA_WHATSAPP_LINGUA),
      ),
      signal: AbortSignal.timeout(LIMITE_MS),
    });
    if (!r.ok) {
      log.error('alerta.lead', { ...base, status: r.status, errorCode: `http_${r.status}`, durationMs: Date.now() - inicio, outcome: 'failed' });
      return { canal: 'whatsapp', enviado: false, motivo: 'falhou' };
    }
    log.info('alerta.lead', { ...base, status: r.status, durationMs: Date.now() - inicio, outcome: 'sent' });
    return { canal: 'whatsapp', enviado: true };
  } catch (erro) {
    log.error('alerta.lead', { ...base, errorCode: (erro as { name?: string }).name ?? 'erro', durationMs: Date.now() - inicio, outcome: 'failed' });
    return { canal: 'whatsapp', enviado: false, motivo: 'falhou' };
  }
}

/** Envia pelos dois canais em paralelo; um que falhe não trava o outro. */
export async function alertarEquipa(p: PedidoAlerta): Promise<readonly ResultadoCanal[]> {
  if (serverEnv().ALERTA_LEADS !== 'on') {
    log.info('alerta.lead', { correlationId: p.correlationId, entityType: 'diagnostic', entityId: p.diagnosticId, reason: 'ALERTA_LEADS=off', outcome: 'skipped' });
    return [
      { canal: 'email', enviado: false, motivo: 'desligado' },
      { canal: 'whatsapp', enviado: false, motivo: 'desligado' },
    ];
  }
  return Promise.all([porEmail(p), porWhatsapp(p)]);
}
