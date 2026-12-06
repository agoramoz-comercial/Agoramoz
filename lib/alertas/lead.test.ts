import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetServerEnvCache } from '@/lib/config/env';
import type { LeadInput } from '@/lib/forms/lead-schema';
import { alertarEquipa, corpoWhatsapp, emailDoAlerta, ligacaoResponder } from './lead';

const LEAD = {
  country: 'mz',
  sector: 'logistica',
  company: 'Transportes <Exemplo>',
  companySize: '10-49',
  processToImprove: ['comercial', 'operacoes'],
  problemImpact: 'Atrasos nas entregas',
  decisionTimeframe: '1-3-meses',
  investmentBand: 'mz-2',
  decisionRole: 'decisor',
  name: 'Ana Exemplo',
  workEmail: 'ana@exemplo.co.mz',
  phone: '+258 84 000 0000',
  consent: true,
  idioma: 'pt',
} as unknown as LeadInput;

function ok() {
  return vi.fn(async () => new Response('{}', { status: 200 }));
}

function ligar(extra: Record<string, string> = {}) {
  const base: Record<string, string> = {
    ALERTA_LEADS: 'on',
    RESEND_API_KEY: 're_teste_0123456789',
    WHATSAPP_CLOUD_TOKEN: 'token-de-teste-com-mais-de-vinte',
    WHATSAPP_PHONE_NUMBER_ID: '1234567890',
    ALERTA_WHATSAPP_PARA: '+258840000001',
    ...extra,
  };
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v);
  resetServerEnvCache();
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  resetServerEnvCache();
});

describe('conteúdo do alerta', () => {
  it('o e-mail escapa HTML e leva a consola e a resposta por WhatsApp', () => {
    const e = emailDoAlerta(LEAD, 'abc-123');
    expect(e.subject).toContain('Transportes <Exemplo>');
    expect(e.html).toContain('Transportes &lt;Exemplo&gt;');
    expect(e.html).not.toContain('<Exemplo>');
    expect(e.text).toContain('https://agoramoz.com/admin/diagnosticos/abc-123');
    expect(e.text).toContain('https://wa.me/258840000000?text=');
  });

  it('a resposta por WhatsApp usa só dígitos e o primeiro nome', () => {
    const url = ligacaoResponder(LEAD)!;
    expect(url.startsWith('https://wa.me/258840000000?text=')).toBe(true);
    expect(decodeURIComponent(url)).toContain('Olá Ana,');
    expect(ligacaoResponder({ ...LEAD, phone: '123' })).toBeNull();
  });

  it('o WhatsApp vai por modelo, com empresa, setor, país e ligação', () => {
    const c = corpoWhatsapp(LEAD, 'abc', '+258 84 000 0001', 'novo_pedido', 'pt_PT');
    expect(c.to).toBe('258840000001');
    expect(c.type).toBe('template');
    expect(c.template.components[0]!.parameters.map((x) => x.text)).toEqual([
      'Transportes <Exemplo>',
      'logistica',
      'mz',
      'https://agoramoz.com/admin/diagnosticos/abc',
    ]);
  });
});

describe('envio', () => {
  it('desligado: não chama nenhum serviço', async () => {
    ligar({ ALERTA_LEADS: 'off' });
    const f = ok();
    const r = await alertarEquipa({ input: LEAD, diagnosticId: 'd1', correlationId: 'c1', fetcher: f });
    expect(f).not.toHaveBeenCalled();
    expect(r.every((x) => !x.enviado)).toBe(true);
  });

  it('ligado: envia e-mail à equipa e WhatsApp ao número configurado', async () => {
    ligar();
    const f = ok();
    const r = await alertarEquipa({ input: LEAD, diagnosticId: 'd1', correlationId: 'c1', fetcher: f });
    expect(r).toEqual([
      { canal: 'email', enviado: true },
      { canal: 'whatsapp', enviado: true },
    ]);
    const urls = f.mock.calls.map((c) => String((c as unknown[])[0]));
    expect(urls).toContain('https://api.resend.com/emails');
    expect(urls.some((u) => u.startsWith('https://graph.facebook.com/') && u.endsWith('/1234567890/messages'))).toBe(true);
    const email = JSON.parse(String(((f.mock.calls.find((c) => String((c as unknown[])[0]).includes('resend')) as unknown[])[1] as RequestInit).body));
    expect(email.to).toEqual(['comercial@agoramoz.com']);
    expect(email.reply_to).toBe('ana@exemplo.co.mz');
  });

  it('sem configuração do WhatsApp: o e-mail segue na mesma', async () => {
    ligar({ WHATSAPP_CLOUD_TOKEN: '' });
    const f = ok();
    const r = await alertarEquipa({ input: LEAD, diagnosticId: 'd1', correlationId: 'c1', fetcher: f });
    expect(r).toEqual([
      { canal: 'email', enviado: true },
      { canal: 'whatsapp', enviado: false, motivo: 'sem-configuracao' },
    ]);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('um canal que falha não trava o outro e não lança', async () => {
    ligar();
    const f = vi.fn(async (url: string) =>
      url.includes('resend') ? new Response('x', { status: 500 }) : new Response('{}', { status: 200 }),
    );
    const r = await alertarEquipa({ input: LEAD, diagnosticId: 'd1', correlationId: 'c1', fetcher: f as unknown as typeof fetch });
    expect(r).toEqual([
      { canal: 'email', enviado: false, motivo: 'falhou' },
      { canal: 'whatsapp', enviado: true },
    ]);
  });

  it('os logs não levam nome, e-mail, telefone nem empresa', async () => {
    ligar();
    const linhas: string[] = [];
    for (const m of ['log', 'warn', 'error'] as const)
      vi.spyOn(console, m).mockImplementation((...a: unknown[]) => void linhas.push(a.map(String).join(' ')));
    await alertarEquipa({ input: LEAD, diagnosticId: 'd1', correlationId: 'c1', fetcher: ok() });
    const tudo = linhas.join('\n');
    expect(tudo).toContain('alerta.lead');
    for (const pii of ['Ana', 'ana@exemplo', '840000000', 'Transportes']) expect(tudo).not.toContain(pii);
  });
});
