/**
 * OMX-INT — Estado real de cada integração (§11). Regra NO FAKE
 * INTEGRATIONS: AVAILABLE só depois de uma resposta verdadeira do fornecedor
 * (ou, quando não há chamada barata, diz-se claramente que só se viu a
 * configuração). Os segredos lêem-se do ambiente e nunca saem daqui.
 */

export const ESTADOS_INTEGRACAO = ['AVAILABLE', 'PERMISSION_REQUIRED', 'NOT_CONFIGURED', 'BLOCKED', 'ERROR'] as const;
export type EstadoIntegracao = (typeof ESTADOS_INTEGRACAO)[number];

export interface EnvIntegracoes {
  NVIDIA_API_KEY?: string;
  NVIDIA_BASE_URL?: string;
  AGENTES_ENGINE?: string;
  PAYPAL_ENV?: string;
  PAYPAL_CLIENT_ID?: string;
  PAYPAL_CLIENT_SECRET?: string;
  CAL_LINK?: string;
  CAL_API_KEY?: string;
  N8N_BASE_URL?: string;
  N8N_API_KEY?: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  RESEND_API_KEY?: string;
  WHATSAPP_CLOUD_TOKEN?: string;
  WHATSAPP_PHONE_NUMBER_ID?: string;
  LINKEDIN_CLIENT_ID?: string;
  LINKEDIN_CLIENT_SECRET?: string;
  VERCEL?: string;
}

export const INTEGRACOES = [
  { id: 'nvidia', nome: 'Motor de IA (NVIDIA)' },
  { id: 'supabase', nome: 'Supabase (base de dados)' },
  { id: 'paypal', nome: 'PayPal (pagamentos e cartão)' },
  { id: 'cal', nome: 'Cal.com (agenda)' },
  { id: 'n8n', nome: 'n8n (workflows)' },
  { id: 'resend', nome: 'Resend (e-mail)' },
  { id: 'linkedin', nome: 'LinkedIn (API)' },
  { id: 'whatsapp', nome: 'WhatsApp Business (Meta)' },
  { id: 'vercel', nome: 'Vercel (alojamento)' },
] as const;
export type IdIntegracao = (typeof INTEGRACOES)[number]['id'];

export interface Verificacao {
  readonly id: IdIntegracao;
  readonly estado: EstadoIntegracao;
  readonly diagnostico: string;
}

type Ping = (url: string, init: RequestInit) => Promise<{ status: number }>;

async function ping(f: Ping, url: string, init: RequestInit): Promise<number> {
  try {
    const r = await f(url, { ...init, signal: AbortSignal.timeout(8000), cache: 'no-store' });
    return r.status;
  } catch {
    return 0;
  }
}

function porStatus(id: IdIntegracao, status: number, ok: string): Verificacao {
  if (status >= 200 && status < 300) return { id, estado: 'AVAILABLE', diagnostico: ok };
  if (status === 401 || status === 403) return { id, estado: 'PERMISSION_REQUIRED', diagnostico: `O fornecedor recusou a credencial (HTTP ${status}).` };
  if (status === 0) return { id, estado: 'ERROR', diagnostico: 'Sem resposta do fornecedor (rede ou tempo esgotado).' };
  return { id, estado: 'ERROR', diagnostico: `Resposta inesperada (HTTP ${status}).` };
}

const falta = (id: IdIntegracao, vars: string): Verificacao => ({ id, estado: 'NOT_CONFIGURED', diagnostico: `Falta configurar na Vercel: ${vars}.` });

export async function verificarIntegracao(id: IdIntegracao, env: EnvIntegracoes, f: Ping = fetch): Promise<Verificacao> {
  switch (id) {
    case 'nvidia': {
      if (!env.NVIDIA_API_KEY) return falta(id, 'NVIDIA_API_KEY');
      const base = env.NVIDIA_BASE_URL ?? 'https://integrate.api.nvidia.com/v1';
      const v = porStatus(id, await ping(f, `${base}/models`, { headers: { Authorization: `Bearer ${env.NVIDIA_API_KEY}` } }), 'A API respondeu à chave.');
      if (v.estado === 'AVAILABLE' && env.AGENTES_ENGINE !== 'nvidia')
        return { id, estado: 'BLOCKED', diagnostico: 'A chave funciona, mas AGENTES_ENGINE não está em «nvidia».' };
      return v;
    }
    case 'supabase': {
      if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return falta(id, 'SUPABASE_URL e SUPABASE_ANON_KEY');
      return porStatus(id, await ping(f, `${env.SUPABASE_URL}/auth/v1/health`, { headers: { apikey: env.SUPABASE_ANON_KEY } }), 'O serviço respondeu.');
    }
    case 'paypal': {
      if (!env.PAYPAL_CLIENT_ID || !env.PAYPAL_CLIENT_SECRET) return falta(id, 'PAYPAL_CLIENT_ID e PAYPAL_CLIENT_SECRET');
      const host = env.PAYPAL_ENV === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
      const basic = Buffer.from(`${env.PAYPAL_CLIENT_ID}:${env.PAYPAL_CLIENT_SECRET}`).toString('base64');
      const v = porStatus(
        id,
        await ping(f, `${host}/v1/oauth2/token`, {
          method: 'POST',
          headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'grant_type=client_credentials',
        }),
        `O PayPal emitiu um token (${env.PAYPAL_ENV === 'live' ? 'produção' : 'sandbox'}).`,
      );
      return v;
    }
    case 'cal':
      if (!env.CAL_LINK) return falta(id, 'CAL_LINK');
      return env.CAL_API_KEY
        ? { id, estado: 'AVAILABLE', diagnostico: 'Link público e chave configurados (sem chamada à API nesta verificação).' }
        : { id, estado: 'AVAILABLE', diagnostico: 'Link público de marcação configurado; sem chave da API (só marcação pública).' };
    case 'n8n': {
      if (!env.N8N_BASE_URL || !env.N8N_API_KEY) return falta(id, 'N8N_BASE_URL e N8N_API_KEY');
      return porStatus(
        id,
        await ping(f, `${env.N8N_BASE_URL.replace(/\/$/, '')}/api/v1/workflows?limit=1`, { headers: { 'X-N8N-API-KEY': env.N8N_API_KEY } }),
        'A API do n8n respondeu.',
      );
    }
    case 'resend':
      if (!env.RESEND_API_KEY) return falta(id, 'RESEND_API_KEY');
      return porStatus(
        id,
        await ping(f, 'https://api.resend.com/domains', { headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` } }),
        'A API do Resend respondeu.',
      );
    case 'linkedin':
      if (!env.LINKEDIN_CLIENT_ID || !env.LINKEDIN_CLIENT_SECRET) return falta(id, 'LINKEDIN_CLIENT_ID e LINKEDIN_CLIENT_SECRET (app LinkedIn com OAuth)');
      return {
        id,
        estado: 'PERMISSION_REQUIRED',
        diagnostico: 'A app existe, mas falta o fluxo OAuth e a aprovação dos produtos do LinkedIn (ainda não implementado).',
      };
    case 'whatsapp': {
      if (!env.WHATSAPP_CLOUD_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID) return falta(id, 'WHATSAPP_CLOUD_TOKEN e WHATSAPP_PHONE_NUMBER_ID');
      return porStatus(
        id,
        await ping(f, `https://graph.facebook.com/v21.0/${encodeURIComponent(env.WHATSAPP_PHONE_NUMBER_ID)}`, {
          headers: { Authorization: `Bearer ${env.WHATSAPP_CLOUD_TOKEN}` },
        }),
        'A Graph API reconheceu o número.',
      );
    }
    case 'vercel':
      return env.VERCEL === '1'
        ? { id, estado: 'AVAILABLE', diagnostico: 'A aplicação está a correr na Vercel.' }
        : { id, estado: 'NOT_CONFIGURED', diagnostico: 'A correr fora da Vercel (pré-visualização local).' };
  }
}

export const ROTULO_INTEGRACAO: Readonly<Record<EstadoIntegracao, { texto: string; tom: 'neutro' | 'espera' | 'bom' | 'mau' | 'aviso' }>> = {
  AVAILABLE: { texto: 'Disponível', tom: 'bom' },
  PERMISSION_REQUIRED: { texto: 'Precisa de permissão', tom: 'aviso' },
  NOT_CONFIGURED: { texto: 'Por configurar', tom: 'espera' },
  BLOCKED: { texto: 'Bloqueada', tom: 'mau' },
  ERROR: { texto: 'Erro', tom: 'mau' },
};
