import { describe, expect, it } from 'vitest';
import { botoesVisiveis, planoDaAccao, precisaDoPdf } from './partilha';

const T = { pergunta: 'P?', resumo: 'Resumo', pagina: 'https://agoramoz.com/civico' };
const LIG = 'https://agoramoz.com/api/civico/documento/abc.def.ghi';

describe('contrato dos botões do documento', () => {
  it('Descarregar PDF descarrega sempre o ficheiro', () => {
    for (const podeFicheiro of [true, false])
      for (const partilhaPorLigacao of [true, false])
        expect(planoDaAccao('descarregar', { podeFicheiro, partilhaPorLigacao }, { ...T, ligacao: null })).toEqual({ tipo: 'ficheiro' });
  });

  it('telemóvel: WhatsApp e LinkedIn partilham o ficheiro (navigator.share)', () => {
    const c = { podeFicheiro: true, partilhaPorLigacao: false };
    expect(planoDaAccao('whatsapp', c, { ...T, ligacao: null }).tipo).toBe('partilhar-ficheiro');
    expect(planoDaAccao('linkedin', c, { ...T, ligacao: null }).tipo).toBe('partilhar-ficheiro');
    expect(botoesVisiveis(c)).toEqual(['descarregar', 'whatsapp', 'linkedin']);
  });

  it('computador com link: wa.me com resumo e link; LinkedIn share-offsite com o link', () => {
    const c = { podeFicheiro: false, partilhaPorLigacao: true };
    const wa = planoDaAccao('whatsapp', c, { ...T, ligacao: LIG });
    expect(wa.tipo === 'abrir' && wa.url).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(wa.tipo === 'abrir' && decodeURIComponent(wa.url)).toContain(LIG);
    const li = planoDaAccao('linkedin', c, { ...T, ligacao: LIG });
    expect(li).toEqual({ tipo: 'abrir', url: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(LIG)}` });
    expect(precisaDoPdf('whatsapp', c)).toBe(true);
  });

  it('computador sem segredo: sem LinkedIn; WhatsApp leva a página, sem esperar pelo PDF', () => {
    const c = { podeFicheiro: false, partilhaPorLigacao: false };
    expect(botoesVisiveis(c)).toEqual(['descarregar', 'whatsapp']);
    expect(precisaDoPdf('whatsapp', c)).toBe(false);
    const wa = planoDaAccao('whatsapp', c, { ...T, ligacao: null });
    expect(wa.tipo === 'abrir' && decodeURIComponent(wa.url)).toContain(T.pagina);
  });

  it('nenhum botão visível fica sem plano', () => {
    for (const podeFicheiro of [true, false])
      for (const partilhaPorLigacao of [true, false]) {
        const c = { podeFicheiro, partilhaPorLigacao };
        for (const a of botoesVisiveis(c)) expect(planoDaAccao(a, c, { ...T, ligacao: partilhaPorLigacao ? LIG : null })).toBeTruthy();
      }
  });
});
