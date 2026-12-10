import { describe, expect, it } from 'vitest';
import { montarAgenda, resumoSemana, type Tarefa } from './painel';
import { diaNoFuso, inicioSemana, lerAvaliacao } from './validacao';

const fd = (pares: [string, string][]) => {
  const f = new FormData();
  for (const [k, v] of pares) f.append(k, v);
  return f;
};
const tar = (id: string, extra: Partial<Tarefa> = {}): Tarefa => ({
  id, objetivo_id: null, titulo: id, data: null, feita_em: null, criado_em: '2026-12-01T00:00:00Z', ...extra,
});
const diaDe = (iso: string) => diaNoFuso(new Date(iso), 'Africa/Maputo');

describe('MATRIX-22 autoavaliação na conta', () => {
  it('aceita notas 1–10 e até três prioridades com nota', () => {
    expect(lerAvaliacao(fd([['nota_financas', '3'], ['nota_saude', '10'], ['nota_tempo', ''], ['prioridade', 'financas']]))).toEqual({
      notas: { financas: 3, saude: 10 },
      prioridades: ['financas'],
    });
  });
  it('recusa nota inválida, prioridade sem nota, repetida ou a mais, e formulário vazio', () => {
    expect(lerAvaliacao(fd([['nota_saude', '11']]))).toBeNull();
    expect(lerAvaliacao(fd([['nota_saude', '2.5']]))).toBeNull();
    expect(lerAvaliacao(fd([['nota_saude', '5'], ['prioridade', 'financas']]))).toBeNull();
    expect(lerAvaliacao(fd([['nota_saude', '5'], ['prioridade', 'saude'], ['prioridade', 'saude']]))).toBeNull();
    const quatro = ['financas', 'saude', 'tempo', 'carreira'];
    expect(lerAvaliacao(fd([...quatro.map((d) => [`nota_${d}`, '4'] as [string, string]), ...quatro.map((d) => ['prioridade', d] as [string, string])]))).toBeNull();
    expect(lerAvaliacao(fd([['nota_poker', '5']]))).toBeNull();
  });
});

describe('MATRIX-23 semana e agenda', () => {
  it('a semana começa à segunda', () => {
    expect(inicioSemana('2026-12-10')).toBe('2026-12-07'); // quinta
    expect(inicioSemana('2026-12-07')).toBe('2026-12-07'); // segunda
    expect(inicioSemana('2026-12-13')).toBe('2026-12-07'); // domingo
    expect(inicioSemana('2027-01-01')).toBe('2026-12-28');
  });

  it('agenda: 7 dias a partir de amanhã, sem feitas, e conta o que fica para depois', () => {
    const a = montarAgenda(
      [tar('hoje', { data: '2026-12-10' }), tar('amanha', { data: '2026-12-11' }), tar('feita', { data: '2026-12-11', feita_em: 'x' }), tar('d7', { data: '2026-12-17' }), tar('d8', { data: '2026-12-18' })],
      '2026-12-10',
    );
    expect(a.dias.map((d) => d.dia)).toEqual(['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17']);
    expect(a.dias[0]!.tarefas.map((t) => t.id)).toEqual(['amanha']);
    expect(a.dias[6]!.tarefas.map((t) => t.id)).toEqual(['d7']);
    expect(a.depois).toBe(1);
  });

  it('resumo da semana conta no fuso da pessoa', () => {
    const r = resumoSemana(
      {
        tarefas: [{ feita_em: '2026-12-06T22:30:00Z' }, { feita_em: '2026-12-06T21:00:00Z' }, { feita_em: null }],
        habitos: [{ vezes_semana: 5, activo: true }, { vezes_semana: 7, activo: false }],
        registos: [{ dia: '2026-12-07' }, { dia: '2026-12-06' }, { dia: '2026-12-13' }],
      },
      '2026-12-07',
      diaDe,
    );
    // 22:30 UTC de domingo já é segunda em Maputo; 21:00 UTC ainda é domingo.
    expect(r).toEqual({ tarefas_feitas: 1, habitos_feitos: 2, habitos_meta: 5 });
  });
});
