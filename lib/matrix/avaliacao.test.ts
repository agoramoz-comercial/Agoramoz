import { describe, expect, it } from 'vitest';
import { DIMENSOES, SEMANA } from '@/content/matrix';
import {
  ESTADO_VAZIO,
  alternarPrioridade,
  definirNota,
  lerEstado,
  maisBaixas,
  media,
  resumoTexto,
} from './avaliacao';

const IDS = DIMENSOES.map((d) => d.id);

describe('MATRIX-02 autoavaliação', () => {
  it('tem as dez dimensões da especificação, com ids únicos', () => {
    expect(IDS).toHaveLength(10);
    expect(new Set(IDS).size).toBe(10);
  });

  it('o calendário semanal tem os sete dias, a começar ao domingo', () => {
    expect(SEMANA).toHaveLength(7);
    expect(SEMANA[0]!.dia.pt).toBe('Domingo');
    expect(SEMANA[1]!.tema.pt).toBe('Disciplina');
  });

  it('aceita só notas inteiras de 1 a 10', () => {
    let e = definirNota(ESTADO_VAZIO, 'financas', 7);
    expect(e.notas.financas).toBe(7);
    for (const errada of [0, 11, 4.5, NaN]) {
      e = definirNota(e, 'financas', errada);
      expect(e.notas.financas).toBe(7);
    }
  });

  it('nunca deixa escolher mais de três prioridades, e tirar uma liberta lugar', () => {
    let e = ESTADO_VAZIO;
    for (const id of ['financas', 'carreira', 'saude', 'tempo']) e = alternarPrioridade(e, id);
    expect(e.prioridades).toEqual(['financas', 'carreira', 'saude']);
    e = alternarPrioridade(e, 'carreira');
    e = alternarPrioridade(e, 'tempo');
    expect(e.prioridades).toEqual(['financas', 'saude', 'tempo']);
  });

  it('calcula a média só das dimensões classificadas', () => {
    expect(media(ESTADO_VAZIO)).toBeNull();
    let e = definirNota(ESTADO_VAZIO, 'financas', 3);
    e = definirNota(e, 'saude', 8);
    e = definirNota(e, 'tempo', 6);
    expect(media(e)).toBe(5.7);
  });

  it('as mais baixas desempatam pela ordem das dimensões', () => {
    let e = ESTADO_VAZIO;
    for (const [id, n] of [['satisfacao', 2], ['financas', 2], ['carreira', 9], ['saude', 4]] as const) e = definirNota(e, id, n);
    expect(maisBaixas(e, IDS)).toEqual(['financas', 'satisfacao', 'saude']);
  });

  it('recusa estado adulterado no armazenamento', () => {
    expect(lerEstado(null, IDS)).toEqual(ESTADO_VAZIO);
    expect(lerEstado('{não é json', IDS)).toEqual(ESTADO_VAZIO);
    expect(lerEstado('"texto"', IDS)).toEqual(ESTADO_VAZIO);
    const bruto = JSON.stringify({
      notas: { financas: 5, saude: 99, desconhecida: 4, tempo: '7', carreira: 2.5 },
      prioridades: ['financas', 'financas', 'x', 'saude', 'tempo', 'carreira'],
    });
    expect(lerEstado(bruto, IDS)).toEqual({ notas: { financas: 5 }, prioridades: ['financas', 'saude', 'tempo'] });
  });

  it('o resumo lista notas, média e prioridades com a primeira ação', () => {
    let e = definirNota(ESTADO_VAZIO, 'financas', 4);
    e = alternarPrioridade(e, 'financas');
    const dims = DIMENSOES.map((d) => ({ id: d.id, nome: d.nome.pt, accao: d.primeiraAccao.pt }));
    const texto = resumoTexto(e, dims, { cabecalho: 'C', media: 'M', prioridades: 'P', primeiraAccao: 'A' });
    expect(texto).toContain('Saúde financeira: 4/10');
    expect(texto).toContain('Carreira: —/10');
    expect(texto).toContain('M: 4');
    expect(texto).toContain('1. Saúde financeira — A: Esta semana');
  });
});
