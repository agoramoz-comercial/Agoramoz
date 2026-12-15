import { describe, expect, it } from 'vitest';
import { formatarTotais, resumirFinanceiro, type EncomendaFin, type PropostaFin } from './financeiro-regras';

const enc = (estado: string, valor: number, paga_em: string | null = '2026-12-10T10:00:00Z'): EncomendaFin => ({
  id: estado + valor,
  produto_id: 'diagnostico-completo',
  valor_cents: valor,
  moeda: 'USD',
  estado,
  deal_id: null,
  created_at: '2026-11-01T00:00:00Z',
  paga_em,
});
const prop = (estado: string, total: number, moeda = 'MZN', dealId: string | null = 'd'): PropostaFin => ({
  id: estado + total,
  projeto: 'P',
  cliente: 'C',
  estado,
  moeda,
  total,
  dealId,
  actualizada: '2026-12-01',
});

describe('resumo financeiro', () => {
  it('soma só o que o PayPal pagou e separa o mês corrente', () => {
    const r = resumirFinanceiro(
      [enc('paga', 29700), enc('paga', 99700, '2026-10-02T00:00:00Z'), enc('criada', 29700), enc('reembolsada', 29700)],
      [],
      new Date('2026-12-15'),
    );
    expect(r.paypal).toMatchObject({ recebidoCents: 129400, reembolsadoCents: 29700, pagas: 2, porPagar: 1, mesCents: 29700 });
  });

  it('agrupa propostas por moeda e assinala as aceites sem oportunidade', () => {
    const r = resumirFinanceiro([], [prop('enviada', 1000), prop('enviada', 500, 'USD'), prop('aceite', 2000, 'MZN', null), prop('rascunho', 9)]);
    expect(r.propostas?.enviadas).toEqual({ MZN: 1000, USD: 500 });
    expect(r.propostas?.aceites).toEqual({ MZN: 2000 });
    expect(r.propostas?.aceitesSemOportunidade).toHaveLength(1);
  });

  it('diz «por ler» (null) quando a tabela falha', () => {
    expect(resumirFinanceiro(null, null)).toEqual({ paypal: null, propostas: null });
  });

  it('formata totais com espaço de milhar', () => {
    expect(formatarTotais({ MZN: 1735000, USD: 0 })).toBe('1 735 000 MZN');
    expect(formatarTotais({})).toBe('—');
  });
});
