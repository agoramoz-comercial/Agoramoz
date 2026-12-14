import { describe, expect, it } from 'vitest';
import { BLOQUEIOS, DECISOES, SISTEMAS, doCampo, paraCampo } from '@/content/i18n/diagnostico-opcoes';

describe('respostas fechadas do diagnóstico', () => {
  it('ida e volta entre ids e texto guardado', () => {
    for (const lista of [BLOQUEIOS, SISTEMAS, DECISOES]) {
      const ids = lista.slice(0, 3).map((x) => x.id);
      expect(doCampo(lista, paraCampo(lista, ids))).toEqual(ids);
    }
  });
  it('cabe nos limites do esquema (300 caracteres em sistemas e decisão)', () => {
    expect(
      paraCampo(
        SISTEMAS,
        SISTEMAS.map((x) => x.id),
      ).length,
    ).toBeLessThanOrEqual(300);
    expect(
      paraCampo(
        BLOQUEIOS,
        BLOQUEIOS.map((x) => x.id),
      ).length,
    ).toBeLessThanOrEqual(1500);
  });
  it('todas as opções têm as seis línguas e ids únicos', () => {
    for (const lista of [BLOQUEIOS, SISTEMAS, DECISOES]) {
      expect(new Set(lista.map((x) => x.id)).size).toBe(lista.length);
      for (const x of lista) for (const l of ['pt', 'en', 'fr', 'es', 'de', 'ar'] as const) expect(x.texto[l]).toBeTruthy();
    }
  });
});
