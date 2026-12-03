import { afterEach, describe, expect, it, vi } from 'vitest';
import { normalizar } from '@/lib/civico/resposta';
import { VALIDADE_MS, tokenDoDocumento } from '@/lib/civico/link-documento';
import { resetServerEnvCache } from '@/lib/config/env';

const SEGREDO = 'd'.repeat(40);
const DADOS = {
  pergunta: 'Quantos dias de licença de paternidade tenho direito?',
  resposta: { ...normalizar('Tem direito a sete dias de licença.')!, texto: '' },
  oficial: [{ numero: '13/2023', n: 15 }],
};

async function pedir(token: string, segredo?: string) {
  vi.stubEnv('CIVICO_LINK_SECRET', segredo ?? '');
  resetServerEnvCache();
  const { GET } = await import('./route');
  return GET(new Request(`https://agoramoz.com/api/civico/documento/${token}`), { params: Promise.resolve({ token }) });
}

afterEach(() => {
  vi.unstubAllEnvs();
  resetServerEnvCache();
});

describe('GET /api/civico/documento/[token]', () => {
  it('sem segredo configurado: 404', async () => {
    expect((await pedir(tokenDoDocumento(SEGREDO, DADOS)!)).status).toBe(404);
  });
  it('token adulterado: 404, sem cache e sem indexação', async () => {
    const t = tokenDoDocumento(SEGREDO, DADOS)!;
    const [p, exp, sig] = t.split('.');
    const outro = tokenDoDocumento(SEGREDO, { ...DADOS, pergunta: 'Outra pergunta qualquer sobre a lei?' })!.split('.')[0];
    for (const mau of ['nada', `${outro}.${exp}.${sig}`, `${p}.${exp}.${'A'.repeat(43)}`]) {
      const res = await pedir(mau, SEGREDO);
      expect(res.status).toBe(404);
      expect(res.headers.get('cache-control')).toBe('private, no-store');
      expect(res.headers.get('x-robots-tag')).toContain('noindex');
    }
  });
  it('assinado com outro segredo: 404', async () => {
    expect((await pedir(tokenDoDocumento('x'.repeat(40), DADOS)!, SEGREDO)).status).toBe(404);
  });
  it('token expirado: 410', async () => {
    const velho = tokenDoDocumento(SEGREDO, DADOS, Date.now() - VALIDADE_MS - 60_000)!;
    expect((await pedir(velho, SEGREDO)).status).toBe(410);
  });
  it('token válido: o PDF, regenerado do corpus', async () => {
    const res = await pedir(tokenDoDocumento(SEGREDO, DADOS)!, SEGREDO);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/pdf');
  }, 30_000);
  it('token válido mas com citação por conferir: 404 (nunca imprime o inventado)', async () => {
    const mau = {
      ...DADOS,
      resposta: { ...normalizar('> "O trabalhador tem direito a uma licença de paternidade de noventa dias pagos pelo Estado."')!, texto: '' },
    };
    expect((await pedir(tokenDoDocumento(SEGREDO, mau)!, SEGREDO)).status).toBe(404);
  });
});
