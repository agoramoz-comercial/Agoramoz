import { valorPaypal, type Produto } from '@/content/loja/catalogo';

/**
 * Cliente mínimo da API REST do PayPal (Orders v2), só no servidor.
 *
 * Fluxo por redirecção, sem o SDK JavaScript do PayPal no browser: a CSP do
 * site continua sem scripts de terceiros. O servidor cria a ordem com o preço
 * do catálogo, o comprador aprova no PayPal e volta a `/api/loja/confirmar`, onde o
 * servidor captura e confere valor, moeda e encomenda.
 */

export interface ConfigPaypal {
  readonly ambiente: 'sandbox' | 'live';
  readonly clientId: string;
  readonly segredo: string;
  readonly fetcher?: typeof fetch;
}

const LIMITE_MS = 20_000;

export function basePaypal(ambiente: 'sandbox' | 'live'): string {
  return ambiente === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
}

export class ErroPaypal extends Error {
  constructor(
    readonly etapa: string,
    readonly status: number,
  ) {
    super(`PayPal ${etapa} falhou (${status})`);
  }
}

async function tokenDeAcesso(c: ConfigPaypal): Promise<string> {
  const r = await (c.fetcher ?? fetch)(`${basePaypal(c.ambiente)}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      authorization: `Basic ${Buffer.from(`${c.clientId}:${c.segredo}`).toString('base64')}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(LIMITE_MS),
  });
  if (!r.ok) throw new ErroPaypal('token', r.status);
  const j = (await r.json()) as { access_token?: string };
  if (!j.access_token) throw new ErroPaypal('token', 502);
  return j.access_token;
}

async function chamar(c: ConfigPaypal, etapa: string, caminho: string, corpo: unknown, idempotencia?: string): Promise<unknown> {
  const token = await tokenDeAcesso(c);
  const r = await (c.fetcher ?? fetch)(`${basePaypal(c.ambiente)}${caminho}`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      ...(idempotencia ? { 'paypal-request-id': idempotencia } : {}),
    },
    body: JSON.stringify(corpo),
    signal: AbortSignal.timeout(LIMITE_MS),
  });
  if (!r.ok) throw new ErroPaypal(etapa, r.status);
  return r.json();
}

export interface OrdemCriada {
  readonly id: string;
  readonly aprovar: string;
}

export type MetodoPagamento = 'paypal' | 'cartao';

export function corpoDaOrdem(p: Produto, encomendaId: string, voltar: string, cancelar: string, idioma: 'pt' | 'en', metodo: MetodoPagamento = 'paypal') {
  return {
    intent: 'CAPTURE',
    purchase_units: [
      {
        reference_id: p.id,
        custom_id: encomendaId,
        description: `AGORAMOZ · ${p.nome}`.slice(0, 127),
        amount: { currency_code: 'USD', value: valorPaypal(p.precoCents) },
      },
    ],
    payment_source: {
      paypal: {
        experience_context: {
          brand_name: 'AGORAMOZ',
          locale: idioma === 'en' ? 'en-US' : 'pt-PT',
          shipping_preference: 'NO_SHIPPING',
          user_action: 'PAY_NOW',
          // Cartão: o PayPal abre directamente o pagamento como convidado (crédito ou débito, sem conta).
          landing_page: metodo === 'cartao' ? 'GUEST_CHECKOUT' : 'LOGIN',
          return_url: voltar,
          cancel_url: cancelar,
        },
      },
    },
  };
}

export async function criarOrdem(
  c: ConfigPaypal,
  p: Produto,
  encomendaId: string,
  voltar: string,
  cancelar: string,
  idioma: 'pt' | 'en',
  metodo: MetodoPagamento = 'paypal',
): Promise<OrdemCriada> {
  const j = (await chamar(c, 'criar', '/v2/checkout/orders', corpoDaOrdem(p, encomendaId, voltar, cancelar, idioma, metodo), `criar-${encomendaId}`)) as {
    id?: string;
    links?: { rel: string; href: string }[];
  };
  const aprovar = j.links?.find((l) => l.rel === 'payer-action' || l.rel === 'approve')?.href;
  if (!j.id || !aprovar || !aprovar.startsWith('https://')) throw new ErroPaypal('criar', 502);
  return { id: j.id, aprovar };
}

export async function capturarOrdem(c: ConfigPaypal, ordemId: string): Promise<unknown> {
  if (!/^[A-Z0-9]{5,64}$/.test(ordemId)) throw new ErroPaypal('capturar', 400);
  return chamar(c, 'capturar', `/v2/checkout/orders/${ordemId}/capture`, {}, `capturar-${ordemId}`);
}

export type Conferencia = { readonly ok: true; readonly captureId: string } | { readonly ok: false; readonly motivo: string };

/**
 * Confere a resposta da captura contra a encomenda guardada. Puro e testado:
 * é aqui que um pagamento de valor diferente, de outra moeda ou de outra
 * encomenda é recusado.
 */
export function conferirCaptura(resposta: unknown, esperado: { encomendaId: string; valorCents: number; moeda: string }): Conferencia {
  const r = resposta as {
    status?: string;
    purchase_units?: {
      custom_id?: string;
      payments?: { captures?: { id?: string; status?: string; custom_id?: string; amount?: { currency_code?: string; value?: string } }[] };
    }[];
  };
  if (r?.status !== 'COMPLETED') return { ok: false, motivo: 'estado' };
  const unidade = r.purchase_units?.[0];
  const captura = unidade?.payments?.captures?.[0];
  if (!captura?.id || captura.status !== 'COMPLETED') return { ok: false, motivo: 'captura' };
  const custom = captura.custom_id ?? unidade?.custom_id;
  if (custom !== esperado.encomendaId) return { ok: false, motivo: 'encomenda' };
  if (captura.amount?.currency_code !== esperado.moeda) return { ok: false, motivo: 'moeda' };
  if (captura.amount?.value !== (esperado.valorCents / 100).toFixed(2)) return { ok: false, motivo: 'valor' };
  return { ok: true, captureId: captura.id };
}

/** Verifica a assinatura de um webhook com a API do PayPal. */
export async function webhookValido(c: ConfigPaypal, webhookId: string, cabecalhos: Headers, evento: unknown): Promise<boolean> {
  const h = (n: string) => cabecalhos.get(n) ?? '';
  const corpo = {
    auth_algo: h('paypal-auth-algo'),
    cert_url: h('paypal-cert-url'),
    transmission_id: h('paypal-transmission-id'),
    transmission_sig: h('paypal-transmission-sig'),
    transmission_time: h('paypal-transmission-time'),
    webhook_id: webhookId,
    webhook_event: evento,
  };
  if (!corpo.transmission_id || !corpo.transmission_sig || !corpo.cert_url) return false;
  try {
    const j = (await chamar(c, 'webhook', '/v1/notifications/verify-webhook-signature', corpo)) as { verification_status?: string };
    return j.verification_status === 'SUCCESS';
  } catch {
    return false;
  }
}
