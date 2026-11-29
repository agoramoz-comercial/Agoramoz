import { describe, expect, it } from 'vitest';
import { CHAVES_SITE, limparValor } from './campos';

describe('textos do site editáveis', () => {
  it('só os blocos previstos', () => {
    expect(CHAVES_SITE).toEqual(['inicio.hero', 'solucoes.cabecalho']);
  });
  it('limpa: campos desconhecidos saem, HTML e controlo saem, corta ao máximo, vazios saem', () => {
    const v = limparValor('inicio.hero', { titulo: ' Olá <b>mundo</b> ', cta: '', script: 'x', etiqueta: 'a'.repeat(200) });
    expect(v).toEqual({ titulo: 'Olá b mundo /b', etiqueta: 'a'.repeat(80) });
    expect(limparValor('solucoes.cabecalho', null)).toEqual({});
  });
});
