import { describe, expect, it } from 'vitest';
import { estadoOrcamentos, fluxoDoMes, lerValor, patrimonio, progressoMeta, saldoConta, type ContaFin, type Movimento } from './riqueza';

const conta = (id: string, extra: Partial<ContaFin> = {}): ContaFin => ({
  id, nome: id, tipo: 'banco', natureza: 'ativo', moeda: 'MZN', saldo_inicial_cent: 0, arquivada: false, ...extra,
});
const mov = (conta_id: string, tipo: 'receita' | 'despesa', valor_cent: number, extra: Partial<Movimento> = {}): Movimento => ({
  id: Math.random().toString(), conta_id, data: '2026-12-05', tipo, valor_cent, categoria: tipo === 'receita' ? 'salario' : 'alimentacao', descricao: null, ...extra,
});

describe('MATRIX-30 riqueza', () => {
  it('lê valores como as pessoas os escrevem', () => {
    expect(lerValor('1 234,56')).toBe(123456);
    expect(lerValor('1234.56')).toBe(123456);
    expect(lerValor('1.234,5')).toBe(123450);
    expect(lerValor('1,234.56')).toBe(123456);
    expect(lerValor('12')).toBe(1200);
    expect(lerValor('1.234.567')).toBe(123456700);
    expect(lerValor('0')).toBeNull();
    expect(lerValor('-5')).toBeNull();
    expect(lerValor('12,345')).toBe(1234500); // três casas: separador de milhares
    expect(lerValor('abc')).toBeNull();
    expect(lerValor('9'.repeat(20))).toBeNull();
  });

  it('saldo, património por moeda sem misturar moedas', () => {
    const contas = [
      conta('bci', { saldo_inicial_cent: 100000 }),
      conta('usd', { moeda: 'USD', saldo_inicial_cent: 5000 }),
      conta('casa', { tipo: 'divida', natureza: 'passivo', saldo_inicial_cent: 30000 }),
      conta('velha', { arquivada: true, saldo_inicial_cent: 999999 }),
    ];
    const movs = [mov('bci', 'receita', 50000), mov('bci', 'despesa', 20000), mov('casa', 'despesa', 1)];
    expect(saldoConta(contas[0]!, movs)).toBe(130000);
    expect(saldoConta(contas[2]!, movs)).toBe(30000); // passivo ignora movimentos
    expect(patrimonio(contas, movs)).toEqual([
      { moeda: 'MZN', ativos: 130000, passivos: 30000, liquido: 100000 },
      { moeda: 'USD', ativos: 5000, passivos: 0, liquido: 5000 },
    ]);
  });

  it('fluxo e orçamentos só do mês e da moeda', () => {
    const contas = [conta('bci'), conta('usd', { moeda: 'USD' })];
    const movs = [
      mov('bci', 'despesa', 3000),
      mov('bci', 'despesa', 9000),
      mov('bci', 'despesa', 1000, { data: '2026-11-30' }),
      mov('usd', 'despesa', 7000),
      mov('bci', 'receita', 50000),
    ];
    expect(fluxoDoMes(contas, movs, '2026-12')).toEqual([
      { moeda: 'MZN', receitas: 50000, despesas: 12000 },
      { moeda: 'USD', receitas: 0, despesas: 7000 },
    ]);
    const [o] = estadoOrcamentos([{ id: 'o', categoria: 'alimentacao', moeda: 'MZN', limite_cent: 10000 }], contas, movs, '2026-12');
    expect(o).toMatchObject({ gasto: 12000, restante: -2000, excedido: true });
  });

  it('meta: contada pela conta ligada, ou declarada', () => {
    const contas = [conta('poup', { saldo_inicial_cent: 40000 })];
    expect(progressoMeta({ id: 'm', titulo: 'x', moeda: 'MZN', alvo_cent: 100000, actual_cent: 0, conta_id: 'poup', data_alvo: null }, contas, [])).toEqual({ actual: 40000, fonte: 'conta', cumprida: false });
    expect(progressoMeta({ id: 'm', titulo: 'x', moeda: 'USD', alvo_cent: 100, actual_cent: 150, conta_id: 'poup', data_alvo: null }, contas, [])).toEqual({ actual: 150, fonte: 'declarado', cumprida: true });
  });
});

import { esquemaContaFin, esquemaMovimento, esquemaMetaFin } from './riqueza-validacao';

describe('MATRIX-31 validação da riqueza', () => {
  it('conta: dívida é passivo, moeda da lista', () => {
    expect(esquemaContaFin.parse({ nome: 'Casa', tipo: 'divida', moeda: 'MZN', saldo: '500 000' })).toEqual({ nome: 'Casa', tipo: 'divida', natureza: 'passivo', moeda: 'MZN', saldo_inicial_cent: 50000000 });
    expect(esquemaContaFin.parse({ nome: 'BCI', tipo: 'banco', moeda: 'MZN', saldo: '' }).saldo_inicial_cent).toBe(0);
    expect(esquemaContaFin.safeParse({ nome: 'x', tipo: 'banco', moeda: 'XYZ', saldo: '1' }).success).toBe(false);
  });
  it('movimento: valor positivo, categoria conhecida, id válido', () => {
    const ok = { conta_id: '40000000-0000-0000-0000-000000000001', data: '2026-12-10', tipo: 'despesa', valor: '250,00', categoria: 'alimentacao', descricao: '' };
    expect(esquemaMovimento.parse(ok)).toMatchObject({ valor_cent: 25000, descricao: null });
    expect(esquemaMovimento.safeParse({ ...ok, valor: '0' }).success).toBe(false);
    expect(esquemaMovimento.safeParse({ ...ok, categoria: 'poker' }).success).toBe(false);
    expect(esquemaMovimento.safeParse({ ...ok, conta_id: "x' or 1=1" }).success).toBe(false);
  });
  it('meta: conta opcional', () => {
    expect(esquemaMetaFin.parse({ titulo: 'Fundo', moeda: 'MZN', alvo: '100000', conta_id: '', data_alvo: '' })).toMatchObject({ conta_id: null, data_alvo: null, alvo_cent: 10000000 });
  });
});
