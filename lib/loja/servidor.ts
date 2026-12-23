import 'server-only';
import { precoUsd, type Produto } from '@/content/loja/catalogo';
import { PAGOS_LIGADOS, caminhoPagos } from '@/lib/loja/rotas';
import { serverEnv } from '@/lib/config/env';
import { dbAdmin, payloadCifrado } from '@/lib/db/client';
import { log } from '@/lib/log/logger';
import { SITE_URL } from '@/lib/seo/site';
import { LIMITE_DOWNLOADS, VALIDADE_DOWNLOAD_DIAS, expiraEm, novoToken, type PedidoCompra } from './compra';
import { produtoConhecido, produtoEmVigor, type ProdutoEmVigor } from './produtos';
import { urlDeMarcacaoNoSite } from '@/lib/agendamento/cal';
import { criarIntencao } from '@/lib/agendamento/servidor';
import { capturarOrdem, conferirCaptura, criarOrdem, type ConfigPaypal } from './paypal';

/**
 * Orquestração da compra. Regras:
 * - preço, moeda e produto vêm do catálogo e da encomenda guardada, nunca do browser;
 * - a compra só se regista depois de o PayPal dizer COMPLETED e de conferirmos
 *   valor, moeda e encomenda;
 * - o registo no CRM é uma função transaccional e idempotente (0041);
 * - os logs não levam nome, e-mail nem tokens.
 */

export function configPaypal(): ConfigPaypal | null {
  const env = serverEnv();
  if (!env.PAYPAL_CLIENT_ID || !env.PAYPAL_CLIENT_SECRET) return null;
  return { ambiente: env.PAYPAL_ENV, clientId: env.PAYPAL_CLIENT_ID, segredo: env.PAYPAL_CLIENT_SECRET };
}

/**
 * O botão de compra só aparece com tudo ligado, o preço confirmado no admin e,
 * para skills e pacotes, pelo menos um ficheiro carregado: não se vende o que
 * não se pode entregar.
 */
export function compraDisponivel(p: Produto): boolean {
  const entregavel = p.tipo === 'servico' || p.ficheiros.length > 0;
  return PAGOS_LIGADOS && serverEnv().LOJA === 'on' && configPaypal() !== null && dbAdmin() !== null && p.precoConfirmado && entregavel;
}

export type ResultadoInicio = { ok: true; aprovar: string } | { ok: false; motivo: 'indisponivel' | 'produto' | 'falhou' };

export async function iniciarCompra(pedido: PedidoCompra): Promise<ResultadoInicio> {
  const p = await produtoEmVigor(pedido.produtoId);
  if (!p) return { ok: false, motivo: 'produto' };
  const db = dbAdmin();
  const paypal = configPaypal();
  if (!db || !paypal || !compraDisponivel(p)) return { ok: false, motivo: 'indisponivel' };

  const contacto = payloadCifrado({
    name: pedido.nome,
    workEmail: pedido.email,
    phone: pedido.telefone || undefined,
    empresa: pedido.empresa || undefined,
  });
  const { data, error } = await db
    .from('loja_encomendas')
    .insert({ produto_id: p.id, valor_cents: p.precoCents, moeda: 'USD', idioma: pedido.idioma, contacto })
    .select('id')
    .single();
  if (error || !data) {
    log.error('loja.encomenda', { errorCode: error?.code ?? 'sem-dados', outcome: 'failed' });
    return { ok: false, motivo: 'falhou' };
  }
  const id = (data as { id: string }).id;
  try {
    const ordem = await criarOrdem(
      paypal,
      p,
      id,
      `${SITE_URL}/api/loja/confirmar`,
      `${SITE_URL}${caminhoPagos(pedido.idioma, p.id)}?cancelado=1`,
      pedido.idioma,
      pedido.metodo,
    );
    await db.from('loja_encomendas').update({ paypal_order_id: ordem.id, updated_at: new Date().toISOString() }).eq('id', id);
    log.info('loja.encomenda', { entityId: id, produto: p.id, outcome: 'created' });
    return { ok: true, aprovar: ordem.aprovar };
  } catch (e) {
    log.error('loja.encomenda', { entityId: id, errorCode: (e as Error).message.slice(0, 60), outcome: 'failed' });
    await db.from('loja_encomendas').update({ estado: 'cancelada' }).eq('id', id);
    return { ok: false, motivo: 'falhou' };
  }
}

interface Encomenda {
  id: string;
  produto_id: string;
  valor_cents: number;
  moeda: string;
  estado: string;
  idioma: 'pt' | 'en';
  contacto: { name?: string; workEmail?: string; emailCifrado?: string };
}

export type ResultadoConfirmacao =
  | { ok: true; encomenda: string; produto: string; idioma: 'pt' | 'en'; token: string | null }
  | { ok: false; motivo: 'nao-encontrada' | 'recusada' | 'falhou' };

/** Regista uma captura já conferida: CRM + token + e-mails. Idempotente. */
async function registar(enc: Encomenda, captureId: string): Promise<ResultadoConfirmacao> {
  const db = dbAdmin();
  if (!db) return { ok: false, motivo: 'falhou' };
  const { token, hash } = novoToken();
  const { data, error } = await db.rpc('registar_compra_loja', {
    p_encomenda: enc.id,
    p_capture_id: captureId,
    p_token_hash: hash,
    p_token_expira_em: expiraEm().toISOString(),
  });
  if (error) {
    log.error('loja.registo', { entityId: enc.id, errorCode: error.code ?? 'erro', outcome: 'failed' });
    return { ok: false, motivo: 'falhou' };
  }
  const r = data as { estado?: string; deal_id?: string } | null;
  const nova = r?.estado === 'paga';
  log.info('loja.registo', { entityId: enc.id, produto: enc.produto_id, outcome: nova ? 'paid' : 'already-paid' });
  if (nova) await enviarEmails(enc, token, r?.deal_id ?? null);
  return { ok: true, encomenda: enc.id, produto: enc.produto_id, idioma: enc.idioma, token: nova ? token : null };
}

export async function confirmarCompra(ordemId: string): Promise<ResultadoConfirmacao> {
  const db = dbAdmin();
  const paypal = configPaypal();
  if (!db || !paypal) return { ok: false, motivo: 'falhou' };
  const { data } = await db.from('loja_encomendas').select('*').eq('paypal_order_id', ordemId).maybeSingle();
  const enc = data as Encomenda | null;
  if (!enc) return { ok: false, motivo: 'nao-encontrada' };
  if (enc.estado === 'paga') return { ok: true, encomenda: enc.id, produto: enc.produto_id, idioma: enc.idioma, token: null };
  if (enc.estado !== 'criada') return { ok: false, motivo: 'recusada' };

  let resposta: unknown;
  try {
    resposta = await capturarOrdem(paypal, ordemId);
  } catch (e) {
    log.error('loja.captura', { entityId: enc.id, errorCode: (e as Error).message.slice(0, 60), outcome: 'failed' });
    return { ok: false, motivo: 'recusada' };
  }
  const c = conferirCaptura(resposta, { encomendaId: enc.id, valorCents: enc.valor_cents, moeda: enc.moeda });
  if (!c.ok) {
    log.error('loja.captura', { entityId: enc.id, reason: c.motivo, outcome: 'rejected' });
    return { ok: false, motivo: 'recusada' };
  }
  return registar(enc, c.captureId);
}

/** Webhook: rede de segurança para quem fecha o browser antes de voltar. */
export async function tratarEventoWebhook(evento: { event_type?: string; resource?: Record<string, unknown> }): Promise<void> {
  const db = dbAdmin();
  if (!db) return;
  const recurso = evento.resource ?? {};
  const encomendaId = typeof recurso.custom_id === 'string' ? recurso.custom_id : null;
  if (!encomendaId || !/^[0-9a-f-]{36}$/.test(encomendaId)) return;
  const { data } = await db.from('loja_encomendas').select('*').eq('id', encomendaId).maybeSingle();
  const enc = data as Encomenda | null;
  if (!enc) return;

  if (evento.event_type === 'PAYMENT.CAPTURE.COMPLETED' && enc.estado === 'criada') {
    const c = conferirCaptura(
      { status: 'COMPLETED', purchase_units: [{ custom_id: encomendaId, payments: { captures: [recurso] } }] },
      { encomendaId, valorCents: enc.valor_cents, moeda: enc.moeda },
    );
    if (c.ok) await registar(enc, c.captureId);
    else log.error('loja.webhook', { entityId: enc.id, reason: c.motivo, outcome: 'rejected' });
  } else if (evento.event_type === 'PAYMENT.CAPTURE.REFUNDED' || evento.event_type === 'PAYMENT.CAPTURE.REVERSED') {
    await db.from('loja_encomendas').update({ estado: 'reembolsada', updated_at: new Date().toISOString() }).eq('id', enc.id);
    log.info('loja.webhook', { entityId: enc.id, outcome: 'refunded' });
  } else if (evento.event_type === 'PAYMENT.CAPTURE.DENIED' && enc.estado === 'criada') {
    await db.from('loja_encomendas').update({ estado: 'recusada', updated_at: new Date().toISOString() }).eq('id', enc.id);
  }
}

/** Valida o token, conta o download e devolve um URL assinado de 60 s. */
export async function urlDeDownload(
  hash: string,
  ficheiro: string | null,
): Promise<{ ok: true; url: string } | { ok: true; lista: readonly { path: string; nome: string }[]; produto: ProdutoEmVigor } | { ok: false }> {
  const db = dbAdmin();
  if (!db) return { ok: false };
  const env = serverEnv();
  if (!ficheiro) {
    const { data } = await db.from('loja_encomendas').select('produto_id, estado, token_expira_em, downloads').eq('token_hash', hash).maybeSingle();
    const e = data as { produto_id: string; estado: string; token_expira_em: string; downloads: number } | null;
    const p = e ? await produtoConhecido(e.produto_id) : undefined;
    if (!e || !p || e.estado !== 'paga' || new Date(e.token_expira_em) <= new Date() || e.downloads >= LIMITE_DOWNLOADS) return { ok: false };
    return { ok: true, lista: p.ficheirosLoja, produto: p };
  }
  const { data } = await db.rpc('usar_token_loja', { p_token_hash: hash, p_limite: LIMITE_DOWNLOADS });
  const r = data as { ok?: boolean; produto_id?: string } | null;
  const p = r?.ok && r.produto_id ? await produtoConhecido(r.produto_id) : undefined;
  if (!p || !p.ficheiros.includes(ficheiro)) return { ok: false };
  const nome = p.ficheirosLoja.find((f) => f.path === ficheiro)?.nome ?? true;
  const { data: assinado, error } = await db.storage.from(env.LOJA_BUCKET).createSignedUrl(ficheiro, 60, { download: nome });
  if (error || !assinado?.signedUrl) {
    log.error('loja.download', { errorCode: 'storage', outcome: 'failed' });
    return { ok: false };
  }
  return { ok: true, url: assinado.signedUrl };
}

// ── E-mails (Resend) ────────────────────────────────────────────────────────

async function enviarEmails(enc: Encomenda, token: string, dealId: string | null): Promise<void> {
  const env = serverEnv();
  // Retirado da loja entre a encomenda e o pagamento: quem pagou recebe na mesma.
  const p = await produtoConhecido(enc.produto_id);
  if (!p || !env.RESEND_API_KEY) {
    log.warn('loja.email', { entityId: enc.id, reason: 'sem RESEND_API_KEY', outcome: 'skipped' });
    return;
  }
  const email = enc.contacto.emailCifrado ?? enc.contacto.workEmail;
  const nome = enc.contacto.name ?? '';
  const en = enc.idioma === 'en';
  const link = `${SITE_URL}/loja/descarregar/${token}`;
  const marcar = await ligacaoDeMarcacao(dealId, enc.idioma);
  const linhas = en
    ? [
        `Hello ${nome},`,
        `Thank you for buying ${p.nome} (${precoUsd(enc.valor_cents)}).`,
        p.ficheiros.length ? `Your private download link (valid ${VALIDADE_DOWNLOAD_DIAS} days, up to ${LIMITE_DOWNLOADS} downloads): ${link}` : '',
        p.tipo === 'servico'
          ? p.id.startsWith('diagnostico')
            ? `Book your diagnostic video call here (we fill in the diagnosis together during the call): ${marcar}`
            : `Book your first session here: ${marcar}`
          : '',
        p.id.startsWith('diagnostico') ? `Bonus: answer the free online diagnosis before the interview: ${SITE_URL}/en/diagnostico` : '',
        'Any questions, just reply to this email.',
        '— AGORAMOZ',
      ]
    : [
        `Olá ${nome},`,
        `Obrigado pela compra de ${p.nome} (${precoUsd(enc.valor_cents)}).`,
        p.ficheiros.length ? `A sua ligação privada de download (válida ${VALIDADE_DOWNLOAD_DIAS} dias, até ${LIMITE_DOWNLOADS} transferências): ${link}` : '',
        p.tipo === 'servico'
          ? p.id.startsWith('diagnostico')
            ? `Marque aqui a videochamada do diagnóstico (respondemos juntos durante a chamada): ${marcar}`
            : `Marque aqui a primeira sessão: ${marcar}`
          : '',
        p.id.startsWith('diagnostico') ? `Bónus: responda ao diagnóstico online gratuito antes da entrevista: ${SITE_URL}/diagnostico` : '',
        'Qualquer dúvida, responda a este e-mail.',
        '— AGORAMOZ',
      ];
  const anexos = await anexosDaSkill(p);
  if (anexos.length) linhas.splice(2, 0, en ? 'The skill files are attached to this email.' : 'Os ficheiros da skill seguem em anexo neste e-mail.');
  const texto = linhas.filter(Boolean).join('\n\n');
  const envios = [];
  if (email) {
    envios.push(
      resend(env.RESEND_API_KEY, `loja-cliente/${enc.id}`, {
        from: env.EMAIL_FROM,
        to: [email],
        reply_to: env.EMAIL_REPLY_TO,
        subject: en ? `Your ${p.nome} purchase — AGORAMOZ` : `A sua compra: ${p.nome} — AGORAMOZ`,
        text: texto,
        ...(anexos.length ? { attachments: anexos } : {}),
      }),
    );
  }
  envios.push(
    resend(env.RESEND_API_KEY, `loja-equipa/${enc.id}`, {
      from: env.EMAIL_FROM,
      to: [env.ALERTA_EMAIL_PARA],
      subject: `Nova venda na loja: ${p.nome} (${precoUsd(enc.valor_cents)})`,
      text: `Venda paga e registada no CRM (contacto + oportunidade «ganho»).\n\nProduto: ${p.nome}\nEncomenda: ${enc.id}\nVer em ${SITE_URL}/admin/loja`,
    }),
  );
  await Promise.all(envios);
}

/** Limite total dos anexos (o Resend aceita 40 MB; fica margem para a base64). */
export const LIMITE_ANEXOS_BYTES = 15 * 1024 * 1024;

/**
 * Os ficheiros vão em anexo quando cabem no e-mail; acima do limite segue só
 * a ligação privada (que vai sempre, como segunda via).
 */
async function anexosDaSkill(p: ProdutoEmVigor): Promise<{ filename: string; content: string }[]> {
  const total = p.ficheirosLoja.reduce((s, f) => s + (f.bytes || 0), 0);
  const db = dbAdmin();
  if (!db || !p.ficheirosLoja.length || total > LIMITE_ANEXOS_BYTES) return [];
  const bucket = serverEnv().LOJA_BUCKET;
  const anexos: { filename: string; content: string }[] = [];
  for (const f of p.ficheirosLoja) {
    const { data, error } = await db.storage.from(bucket).download(f.path);
    if (error || !data) {
      log.error('loja.anexo', { errorCode: 'storage', outcome: 'failed' });
      return [];
    }
    anexos.push({ filename: f.nome, content: Buffer.from(await data.arrayBuffer()).toString('base64') });
  }
  return anexos;
}

async function resend(chave: string, idempotencia: string, corpo: Record<string, unknown>): Promise<void> {
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${chave}`, 'content-type': 'application/json', 'idempotency-key': idempotencia },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(15_000),
    });
    log.info('loja.email', { status: r.status, outcome: r.ok ? 'sent' : 'failed' });
  } catch {
    log.error('loja.email', { errorCode: 'erro', outcome: 'failed' });
  }
}

/**
 * A ligação de marcação (Cal.com) que liga a chamada à oportunidade da compra:
 * o `ref` vai no fragmento e o webhook do Cal associa a reunião ao negócio.
 * Sem oportunidade ou se falhar, fica a página de marcação simples.
 */
async function ligacaoDeMarcacao(dealId: string | null, idioma: 'pt' | 'en'): Promise<string> {
  const simples = `${SITE_URL}${idioma === 'en' ? '/en' : ''}/marcar`;
  const db = dbAdmin();
  if (!dealId || !db) return simples;
  try {
    return urlDeMarcacaoNoSite(SITE_URL, idioma, await criarIntencao(db, dealId));
  } catch (e) {
    log.warn('loja.marcacao', { errorCode: (e as { code?: string }).code ?? 'erro', outcome: 'fallback' });
    return simples;
  }
}
