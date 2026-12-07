import { describe, expect, it } from 'vitest';
import { chaveCidade, coropletico, mapaMocambique, nivelDe, normalizar } from './mapas';

describe('mapas', () => {
  it('normaliza códigos e ignora o que não é país', () => {
    expect(normalizar({ mz: 2, MZ: 3, XX: 9, PT: 0 })).toEqual({ MZ: 5 });
  });
  it('níveis 0–5 em raiz quadrada', () => {
    expect(nivelDe(0, 10)).toBe(0);
    expect(nivelDe(10, 10)).toBe(5);
    expect(nivelDe(1, 500)).toBe(1);
  });
  it('pinta Moçambique e Portugal no mundo e só África no recorte', () => {
    const m = coropletico({ MZ: 10, PT: 1 });
    expect(m.areas.find((a) => a.iso2 === 'MZ')?.nivel).toBe(5);
    expect(m.areas.find((a) => a.iso2 === 'PT')?.valor).toBe(1);
    expect(m.total).toBe(11);
    const af = coropletico({ MZ: 1 }, 'africa');
    expect(af.areas.some((a) => a.iso2 === 'MZ')).toBe(true);
    expect(af.areas.some((a) => a.iso2 === 'PT')).toBe(false);
  });
  it('cidades: junta variantes e separa as que não têm ponto', () => {
    expect(chaveCidade('Cidade de Maputo')).toBe('maputo');
    expect(chaveCidade('Xai-Xai')).toBe('xai');
    const m = mapaMocambique([
      { cidade: 'Maputo', n: 100 },
      { cidade: 'maputo', n: 4 },
      { cidade: 'Matola', n: 20 },
      { cidade: 'Lugar Nenhum', n: 1 },
    ]);
    expect(m.bolhas.map((b) => [b.cidade, b.n])).toEqual([
      ['Maputo', 104],
      ['Matola', 20],
    ]);
    expect(m.semPonto).toEqual([{ cidade: 'Lugar Nenhum', n: 1 }]);
    expect(m.bolhas[0]!.r).toBeGreaterThan(m.bolhas[1]!.r);
  });
});
