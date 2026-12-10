import { describe, expect, it } from 'vitest';
import {
  coach,
  cumprimentoHabitos,
  diasEntre,
  fluxoMensal,
  meses,
  mesesAteMeta,
  moedaPrincipal,
  porSemana,
  semanas,
  simularPoupanca,
  lerSimulacao,
  type DadosCoach,
} from './inteligencia';
import { lerValor } from './riqueza';

const HOJE = '2026-12-16'; // quarta-feira
const vazio = (): DadosCoach => ({
  hoje: HOJE,
  objetivos: [],
  abertas: [],
  habitos: [],
  registos: [],
  contas: [],
  movimentos: [],
  orcamentos: [],
  materiais: [],
  diasEstudo: [],
  cartoesDevidos: 0,
  revisoes: [],
});
const obj = (id: string, extra: Partial<DadosCoach['objetivos'][number]> = {}) => ({
  id, titulo: `Obj ${id}`, categoria: 'outro', criterio: null, prioridade: 2, data_alvo: null, estado: 'ACTIVE', criado_em: '2026-11-01T00:00:00Z', ...extra,
});
const tarefa = (id: string, data: string | null, objetivo_id: string | null = null) => ({ id, objetivo_id, titulo: id, data, feita_em: null, criado_em: '2026-11-01T00:00:00Z' });

describe('coach', () => {
  it('sem dados não inventa conselhos', () => {
    expect(coach(vazio())).toEqual([]);
  });

  it('R01: três tarefas atrasadas pedem uma missão mais pequena', () => {
    const d = { ...vazio(), abertas: [tarefa('a', '2026-12-01'), tarefa('b', '2026-12-10'), tarefa('c', '2026-12-15'), tarefa('d', HOJE)] };
    expect(coach(d)).toEqual([expect.objectContaining({ regra: 'R01', nivel: 'medio', v: { atrasadas: 3 } })]);
  });

  it('R02 e R10: objetivo ativo sem tarefa e semana sem revisão', () => {
    const d = { ...vazio(), objetivos: [obj('o1', { prioridade: 1 }), obj('o2')], abertas: [tarefa('t', HOJE, 'o2')] };
    const r = coach(d);
    expect(r.map((k) => k.regra)).toEqual(['R02', 'R10']);
    expect(r[0]).toMatchObject({ nivel: 'alto', v: { titulo: 'Obj o1' } });
    expect(r[1]!.v.semana).toBe('2026-12-07');
    // Com revisão da semana passada, R10 cala-se.
    expect(coach({ ...d, revisoes: ['2026-12-07'] }).map((k) => k.regra)).toEqual(['R02']);
    // Objetivos criados só esta semana: a semana passada não conta.
    const novos = d.objetivos.map((o) => ({ ...o, criado_em: '2026-12-15T09:00:00Z' }));
    expect(coach({ ...d, objetivos: novos }).map((k) => k.regra)).toEqual(['R02']);
  });

  it('R03: data alvo perto ou passada', () => {
    const d = { ...vazio(), revisoes: ['2026-12-07'], objetivos: [obj('a', { data_alvo: '2026-12-20' }), obj('b', { data_alvo: '2026-12-01' }), obj('c', { data_alvo: '2027-06-01' })], abertas: ['a', 'b', 'c'].map((k) => tarefa(k, null, k)) };
    const r = coach(d);
    expect(r.map((k) => [k.regra, k.nivel, k.v.faltam])).toEqual([['R03', 'alto', -15], ['R03', 'medio', 4]]);
  });

  it('R04: hábito abaixo de metade da meta nas duas semanas completas', () => {
    const habito = { id: 'h', objetivo_id: null, nome: 'Ler', motivo: null, gatilho: null, vezes_semana: 5, activo: true };
    const reg = (dias: string[]) => dias.map((dia) => ({ habito_id: 'h', dia }));
    // Semanas completas anteriores: 30/11–13/12. 4 registos < metade de 10.
    const fraco = { ...vazio(), habitos: [habito], registos: reg(['2026-11-30', '2026-12-02', '2026-12-08', '2026-12-10', HOJE, '2026-12-15']) };
    expect(coach(fraco)).toEqual([expect.objectContaining({ regra: 'R04', nivel: 'baixo', v: { nome: 'Ler', feitos: 4, meta: 10, vezes: 5 } })]);
    const bom = { ...fraco, registos: reg(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-08', '2026-12-10']) };
    expect(coach(bom)).toEqual([]);
  });

  it('R05 e R06: orçamento passado e défice do mês', () => {
    const contas = [{ id: 'c', nome: 'Banco', tipo: 'banco' as const, natureza: 'ativo' as const, moeda: 'MZN', saldo_inicial_cent: 0, arquivada: false }];
    const mov = (tipo: 'receita' | 'despesa', valor_cent: number, categoria: string) => ({ id: `${tipo}${valor_cent}`, conta_id: 'c', data: '2026-12-05', tipo, valor_cent, categoria, descricao: null });
    const d = { ...vazio(), contas, movimentos: [mov('receita', 10000, 'salario'), mov('despesa', 12000, 'lazer')], orcamentos: [{ id: 'o', categoria: 'lazer', moeda: 'MZN', limite_cent: 5000 }] };
    expect(coach(d).map((k) => [k.regra, k.v])).toEqual([
      ['R05', { categoria: 'lazer', moeda: 'MZN', excesso: 7000 }],
      ['R06', { moeda: 'MZN', defice: 2000 }],
    ]);
    // Antes do dia 10 o défice ainda não é sinal.
    expect(coach({ ...d, hoje: '2026-12-05' }).map((k) => k.regra)).toEqual(['R05']);
  });

  it('R07, R08 e R09: aprender', () => {
    const d = {
      ...vazio(),
      cartoesDevidos: 25,
      materiais: [{ titulo: 'Livro', estado: 'a_estudar', data_alvo: '2026-12-01', total: 10, feito: 4 }],
      diasEstudo: ['2026-12-05'],
    };
    expect(coach(d).map((k) => [k.regra, k.nivel])).toEqual([['R07', 'medio'], ['R08', 'medio'], ['R09', 'baixo']]);
    expect(coach({ ...d, diasEstudo: ['2026-12-14'] }).map((k) => k.regra)).not.toContain('R08');
  });

  it('ordena por gravidade e respeita o máximo', () => {
    const d = { ...vazio(), cartoesDevidos: 80, abertas: Array.from({ length: 8 }, (_, i) => tarefa(`t${i}`, '2026-12-01')) };
    const r = coach(d, 1);
    expect(r).toHaveLength(1);
    expect(r[0]!.nivel).toBe('alto');
  });
});

describe('simulador', () => {
  it('sem juros soma os depósitos', () => {
    const s = simularPoupanca({ inicial: 100_00, mensal: 10_00, taxaAnual: 0, anos: 2 });
    expect(s).toEqual({ final: 340_00, depositado: 340_00, juros: 0, porAno: [220_00, 340_00] });
  });

  it('com juros bate certo com a fórmula fechada', () => {
    const s = simularPoupanca({ inicial: 0, mensal: 1000_00, taxaAnual: 12, anos: 10 });
    const r = 0.01;
    const esperado = Math.round(1000_00 * ((Math.pow(1 + r, 120) - 1) / r));
    expect(s.final).toBe(esperado);
    expect(s.juros).toBe(esperado - 120 * 1000_00);
    expect(s.porAno).toHaveLength(10);
  });

  it('meses até à meta', () => {
    expect(mesesAteMeta({ actual: 500, mensal: 0, taxaAnual: 0, alvo: 100 })).toBe(0);
    expect(mesesAteMeta({ actual: 0, mensal: 100, taxaAnual: 0, alvo: 1000 })).toBe(10);
    expect(mesesAteMeta({ actual: 0, mensal: 0, taxaAnual: 5, alvo: 1000 })).toBeNull();
  });
});

describe('séries', () => {
  it('semanas e contagem por semana', () => {
    const s = semanas(HOJE, 3);
    expect(s).toEqual(['2026-11-30', '2026-12-07', '2026-12-14']);
    expect(porSemana(['2026-12-01', '2026-12-13', HOJE, '2026-11-01'], s)).toEqual([1, 1, 1]);
  });

  it('cumprimento de hábitos em percentagem, limitado a 100', () => {
    const h = [{ id: 'h', objetivo_id: null, nome: 'x', motivo: null, gatilho: null, vezes_semana: 2, activo: true }];
    const s = ['2026-12-07', '2026-12-14'];
    expect(cumprimentoHabitos(h, [{ habito_id: 'h', dia: '2026-12-08' }, ...['14', '15', '16'].map((d) => ({ habito_id: 'h', dia: `2026-12-${d}` }))], s)).toEqual([50, 100]);
    expect(cumprimentoHabitos([], [], s)).toEqual([null, null]);
  });

  it('meses atravessa o ano', () => {
    expect(meses('2026-02-10', 4)).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
  });

  it('fluxo mensal e moeda principal', () => {
    const contas = [
      { id: 'a', nome: 'A', tipo: 'banco' as const, natureza: 'ativo' as const, moeda: 'MZN', saldo_inicial_cent: 0, arquivada: false },
      { id: 'b', nome: 'B', tipo: 'banco' as const, natureza: 'ativo' as const, moeda: 'USD', saldo_inicial_cent: 0, arquivada: false },
    ];
    const mv = [
      { id: '1', conta_id: 'a', data: '2026-11-03', tipo: 'despesa' as const, valor_cent: 300, categoria: 'casa', descricao: null },
      { id: '2', conta_id: 'a', data: '2026-12-03', tipo: 'receita' as const, valor_cent: 900, categoria: 'salario', descricao: null },
      { id: '3', conta_id: 'b', data: '2026-12-03', tipo: 'receita' as const, valor_cent: 50, categoria: 'salario', descricao: null },
    ];
    expect(moedaPrincipal(contas, mv)).toBe('MZN');
    expect(moedaPrincipal(contas, [])).toBeNull();
    expect(fluxoMensal(contas, mv, 'MZN', ['2026-11', '2026-12'])).toEqual([
      { mes: '2026-11', receitas: 0, despesas: 300 },
      { mes: '2026-12', receitas: 900, despesas: 0 },
    ]);
  });

  it('dias entre datas', () => {
    expect(diasEntre('2026-12-16', '2026-12-20')).toBe(4);
    expect(diasEntre('2026-12-16', '2026-12-01')).toBe(-15);
  });
});

describe('lerSimulacao', () => {
  const base = { inicial: '1 000', mensal: '500,50', taxa: '8,5', anos: '10', alvo: '' };
  it('aceita valores escritos por pessoas', () => {
    expect(lerSimulacao(base, lerValor)).toEqual({ inicial: 100000, mensal: 50050, taxaAnual: 8.5, anos: 10, alvo: null });
    expect(lerSimulacao({ ...base, inicial: '', taxa: '' }, lerValor)).toEqual({ inicial: 0, mensal: 50050, taxaAnual: 0, anos: 10, alvo: null });
  });
  it('recusa o que não faz sentido', () => {
    for (const mau of [{ taxa: '51' }, { taxa: '-1' }, { anos: '0' }, { anos: '51' }, { anos: '2.5' }, { mensal: 'abc' }, { alvo: 'x' }, { inicial: '0', mensal: '0' }]) {
      expect(lerSimulacao({ ...base, ...mau }, lerValor)).toBeNull();
    }
  });
});
