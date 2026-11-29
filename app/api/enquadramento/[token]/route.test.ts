import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetServerEnvCache } from '@/lib/config/env';
import { VALIDADE_MS, tokenDoPdf } from '@/lib/email/link-pdf';

vi.mock('@/lib/db/client', () => ({ dbAdmin: () => null }));

const SEGREDO = 'e'.repeat(40);
const ID = '61dc96c7-0214-44c0-88fb-165c1cfd05e1';

async function pedir(token: string, segredo?: string) {
  vi.stubEnv('ENQUADRAMENTO_LINK_SECRET', segredo ?? '');
  resetServerEnvCache();
  const { GET } = await import('./route');
  return GET(new Request(`https://agoramoz.com/api/enquadramento/${token}`), { params: Promise.resolve({ token }) });
}

afterEach(() => {
  vi.unstubAllEnvs();
  resetServerEnvCache();
});

describe('GET /api/enquadramento/[token]', () => {
  it('sem segredo configurado: 404', async () => {
    expect((await pedir(tokenDoPdf(SEGREDO, ID))).status).toBe(404);
  });
  it('token adulterado: 404, sem cache e sem indexação', async () => {
    const res = await pedir('nada', SEGREDO);
    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('x-robots-tag')).toContain('noindex');
  });
  it('token expirado: 410', async () => {
    const velho = tokenDoPdf(SEGREDO, ID, Date.now() - VALIDADE_MS - 60_000);
    expect((await pedir(velho, SEGREDO)).status).toBe(410);
  });
  it('token válido sem base disponível: 503 (nunca o PDF de outro)', async () => {
    expect((await pedir(tokenDoPdf(SEGREDO, ID), SEGREDO)).status).toBe(503);
  });
});
