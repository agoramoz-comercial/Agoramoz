import { describe, expect, it } from 'vitest';
import { montarPainel, type Habito, type Objetivo, type Tarefa } from './painel';
import { diaNoFuso } from './validacao';

const HOJE = '2026-12-10';
const diaDe = (iso: string) => diaNoFuso(new Date(iso), 'Africa/Maputo');
const obj = (id: string, extra: Partial<Objetivo> = {}): Objetivo => ({
  id, titulo: id, categoria: 'outro', criterio: null, prioridade: 2, data_alvo: null, estado: 'ACTIVE', criado_em: '2026-12-01T00:00:00Z', ...extra,
});
const tar = (id: string, extra: Partial<Tarefa> = {}): Tarefa => ({
  id, objetivo_id: null, titulo: id, data: null, feita_em: null, criado_em: `2026-12-0${id.length}T00:00:00Z`, ...extra,
});
const hab = (id: string, extra: Partial<Habito> = {}): Habito => ({
  id, objetivo_id: null, nome: id, motivo: null, gatilho: null, vezes_semana: 7, activo: true, ...extra,
});

describe('MATRIX-18 painel', () => {
  it('missão: atrasadas, depois hoje, depois sem data; futuras e feitas ficam de fora', () => {
    const p = montarPainel(
      {
        objetivos: [],
        tarefas: [
          tar('semdata'),
          tar('hoje', { data: HOJE }),
          tar('amanha', { data: '2026-12-11' }),
          tar('ontem', { data: '2026-12-09' }),
          tar('feita', { data: HOJE, feita_em: '2026-12-10T05:00:00Z' }),
        ],
        habitos: [],
        registos: [],
      },
      HOJE,
      diaDe,
    );
    expect(p.missao.map((t) => t.id)).toEqual(['ontem', 'hoje', 'semdata']);
    expect(p.missao[0]!.atrasada).toBe(true);
    expect(p.feitasHoje.map((t) => t.id)).toEqual(['feita']);
    expect(p.proximas.map((t) => t.id)).toEqual(['amanha']);
  });

  it('feita às 23h30 UTC conta para o dia seguinte em Maputo', () => {
    const p = montarPainel(
      { objetivos: [], tarefas: [tar('t', { feita_em: '2026-12-09T23:30:00Z' })], habitos: [], registos: [] },
      HOJE,
      diaDe,
    );
    expect(p.feitasHoje).toHaveLength(1);
  });

  it('progresso do objetivo é contado em tarefas, e abertos vêm primeiro por prioridade', () => {
    const p = montarPainel(
      {
        objetivos: [obj('a', { prioridade: 3 }), obj('b', { prioridade: 1 }), obj('c', { estado: 'VERIFIED', prioridade: 1 })],
        tarefas: [tar('t1', { objetivo_id: 'a', feita_em: '2026-12-02T10:00:00Z' }), tar('t2', { objetivo_id: 'a' })],
        habitos: [],
        registos: [],
      },
      HOJE,
      diaDe,
    );
    expect(p.objetivos.map((o) => o.id)).toEqual(['b', 'a', 'c']);
    expect(p.objetivos.find((o) => o.id === 'a')).toMatchObject({ total: 2, feitas: 1 });
    expect(p.numeros.objetivosActivos).toBe(2);
    expect(p.numeros.tarefasSemana).toBe(0);
  });

  it('hábitos: sete dias, contagem da semana, arquivados escondidos', () => {
    const p = montarPainel(
      {
        objetivos: [],
        tarefas: [],
        habitos: [hab('ler'), hab('velho', { activo: false })],
        registos: [
          { habito_id: 'ler', dia: HOJE },
          { habito_id: 'ler', dia: '2026-12-04' },
          { habito_id: 'ler', dia: '2026-12-03' }, // fora dos 7 dias
        ],
      },
      HOJE,
      diaDe,
    );
    expect(p.dias).toHaveLength(7);
    expect(p.habitos).toHaveLength(1);
    expect(p.habitos[0]).toMatchObject({ naSemana: 2, hojeFeito: true });
    expect(p.numeros).toMatchObject({ habitosHoje: 1, habitosTotal: 1 });
  });
});
