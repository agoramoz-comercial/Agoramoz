import { afterEach, describe, expect, it, vi } from 'vitest';
import { normalizar } from '@/lib/civico/resposta';
import { lerTokenDoDocumento } from '@/lib/civico/link-documento';
import { resetServerEnvCache } from '@/lib/config/env';

const SEGREDO = 'c'.repeat(40);
const PERGUNTA = 'Quantos dias de licença de paternidade tenho direito?';
const VERDADEIRA = '"O trabalhador tem direito a uma licença por paternidade de sete dias, iniciada no dia seguinte ao do nascimento da criança."';
const INVENTADA = '"O trabalhador tem direito a uma licença por paternidade de trinta dias pagos pelo Estado em todas as situações."';

function corpo(citacao: string, oficial = [{ numero: '13/2023', n: 15 }]) {
  const resposta = normalizar(`Tem direito a sete dias, segundo o artigo 15.\n\n> ${citacao}`)!;
  return { pergunta: PERGUNTA, resposta, oficial };
}

async function pedir(json: unknown, segredo?: string, ip = '203.0.113.' + Math.floor(Math.random() * 250)) {
  vi.stubEnv('CIVICO_LINK_SECRET', segredo ?? '');
  resetServerEnvCache();
  const { POST } = await import('./route');
  return POST(
    new Request('https://agoramoz.com/api/civico/documento', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
      body: JSON.stringify(json),
    }),
  );
}

afterEach(() => {
  vi.unstubAllEnvs();
  resetServerEnvCache();
});

describe('POST /api/civico/documento', () => {
  it('citação que está no corpus: devolve o PDF, sem cache', async () => {
    const res = await pedir(corpo(VERDADEIRA));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/pdf');
    expect(res.headers.get('cache-control')).toContain('no-store');
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
    // Sem segredo, não há link partilhável.
    expect(res.headers.get('x-civico-ligacao')).toBeNull();
  }, 30_000);

  it('citação que NÃO está no corpus: recusada (422)', async () => {
    const res = await pedir(corpo(INVENTADA));
    expect(res.status).toBe(422);
    expect((await res.json()).motivo).toBe('citacao-por-conferir');
  });

  it('artigo que não existe no corpus: recusado (422)', async () => {
    const res = await pedir(corpo(VERDADEIRA, [{ numero: '13/2023', n: 9999 }]));
    expect(res.status).toBe(422);
  });

  it('pergunta com contacto: recusada (422)', async () => {
    const res = await pedir({ ...corpo(VERDADEIRA), pergunta: 'Liguem-me para 841234567, quantos dias de licença tenho?' });
    expect(res.status).toBe(422);
  });

  it('com segredo: traz o link assinado, que lê sem dados pessoais', async () => {
    const res = await pedir(corpo(VERDADEIRA), SEGREDO);
    expect(res.status).toBe(200);
    const ligacao = res.headers.get('x-civico-ligacao')!;
    expect(ligacao).toMatch(/^https:\/\/.+\/api\/civico\/documento\//);
    const lido = lerTokenDoDocumento(SEGREDO, ligacao.split('/').pop()!);
    expect(lido.ok).toBe(true);
    expect(JSON.stringify(lido.ok && lido.dados)).not.toContain(SEGREDO);
  }, 30_000);
});
