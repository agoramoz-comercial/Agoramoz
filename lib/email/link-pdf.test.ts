import { describe, expect, it } from 'vitest';
import { VALIDADE_MS, lerTokenDoPdf, tokenDoPdf, urlDoPdf } from './link-pdf';
import { urlWhatsapp } from './whatsapp';

const S = 's'.repeat(40);
const ID = '61dc96c7-0214-44c0-88fb-165c1cfd05e1';
const T0 = Date.UTC(2026, 10, 29);

describe('link do PDF do enquadramento', () => {
  it('aceita o token certo dentro da validade', () => {
    const t = tokenDoPdf(S, ID, T0);
    expect(lerTokenDoPdf(S, t, T0 + 1000)).toEqual({ ok: true, diagnosticId: ID });
  });
  it('recusa depois de 14 dias', () => {
    const t = tokenDoPdf(S, ID, T0);
    expect(lerTokenDoPdf(S, t, T0 + VALIDADE_MS + 2000)).toEqual({ ok: false, motivo: 'expirado' });
  });
  it('recusa token adulterado, outro segredo ou forma errada', () => {
    const t = tokenDoPdf(S, ID, T0);
    const outroId = t.replace(ID, ID.replace('6', '7'));
    expect(lerTokenDoPdf(S, outroId, T0).ok).toBe(false);
    expect(lerTokenDoPdf('x'.repeat(40), t, T0).ok).toBe(false);
    expect(lerTokenDoPdf(S, 'nada', T0).ok).toBe(false);
    expect(lerTokenDoPdf(S, `${t}x`, T0).ok).toBe(false);
  });
  it('o URL não leva dados pessoais', () => {
    const u = new URL(urlDoPdf('https://agoramoz.com', tokenDoPdf(S, ID, T0)));
    expect(u.pathname.startsWith('/api/enquadramento/')).toBe(true);
    expect(u.search).toBe('');
  });
});

describe('urlWhatsapp', () => {
  it('usa só dígitos e codifica a mensagem com o link', () => {
    const u = new URL(urlWhatsapp('+258 82 478 0097', 'pt', 'https://agoramoz.com/api/enquadramento/x'));
    expect(u.host).toBe('wa.me');
    expect(u.pathname).toBe('/258824780097');
    expect(u.searchParams.get('text')).toContain('https://agoramoz.com/api/enquadramento/x');
  });
  it('em inglês e sem link', () => {
    const u = new URL(urlWhatsapp('258824780097', 'en'));
    expect(u.searchParams.get('text')).toBe('Hello, I have just completed the AGORAMOZ diagnostic.');
  });
});
