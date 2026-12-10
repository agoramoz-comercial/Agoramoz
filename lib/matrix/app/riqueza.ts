/**
 * MATRIX-30 — Finanças pessoais (Fase 2). Puro: valores em cêntimos inteiros,
 * sempre agrupados por moeda. Nunca se somam moedas diferentes e nunca se
 * inventa câmbio. Tudo o que aparece vem do que a pessoa registou.
 */

export const TIPOS_CONTA = ['dinheiro', 'banco', 'poupanca', 'mobile', 'investimento', 'bem', 'divida', 'outro'] as const;
export type TipoConta = (typeof TIPOS_CONTA)[number];
export const CATEGORIAS_DESPESA = ['casa', 'alimentacao', 'transporte', 'saude', 'educacao', 'lazer', 'familia', 'dividas', 'poupanca', 'outro'] as const;
export const CATEGORIAS_RECEITA = ['salario', 'negocio', 'outro'] as const;
export const CATEGORIAS_MOV = ['salario', 'negocio', ...CATEGORIAS_DESPESA] as const;
export const MOEDAS = ['MZN', 'USD', 'EUR', 'ZAR', 'BRL', 'AOA', 'GBP', 'CVE'] as const;

export interface ContaFin {
  id: string;
  nome: string;
  tipo: TipoConta;
  natureza: 'ativo' | 'passivo';
  moeda: string;
  saldo_inicial_cent: number;
  arquivada: boolean;
}
export interface Movimento {
  id: string;
  conta_id: string;
  data: string;
  tipo: 'receita' | 'despesa';
  valor_cent: number;
  categoria: string;
  descricao: string | null;
}
export interface Orcamento {
  id: string;
  categoria: string;
  moeda: string;
  limite_cent: number;
}
export interface MetaFin {
  id: string;
  titulo: string;
  moeda: string;
  alvo_cent: number;
  actual_cent: number;
  conta_id: string | null;
  data_alvo: string | null;
}

const MAX_CENT = 1_000_000_000_000_000;

/**
 * Lê um valor escrito por uma pessoa («1 234,56», «1234.56», «1.234,5», «12»)
 * para cêntimos. Devolve `null` se não for um número positivo com até 2 casas.
 */
export function lerValor(bruto: string): number | null {
  let s = bruto.trim().replace(/[\s ]/g, '');
  if (!/^\d[\d.,]*$/.test(s)) return null;
  const ultimo = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
  let inteiro = s;
  let decimal = '';
  // Separador decimal: o último, se tiver 1 ou 2 dígitos depois.
  if (ultimo >= 0 && s.length - ultimo - 1 <= 2) {
    inteiro = s.slice(0, ultimo);
    decimal = s.slice(ultimo + 1);
  }
  inteiro = inteiro.replace(/[.,]/g, '');
  if (inteiro === '' || !/^\d+$/.test(inteiro) || !/^\d{0,2}$/.test(decimal)) return null;
  s = `${inteiro}${decimal.padEnd(2, '0')}`;
  const cent = Number(s);
  return Number.isSafeInteger(cent) && cent > 0 && cent < MAX_CENT ? cent : null;
}

export function formatarValor(cent: number, moeda: string, idioma: 'pt' | 'en'): string {
  return new Intl.NumberFormat(idioma === 'en' ? 'en-GB' : 'pt-PT', { style: 'currency', currency: moeda, minimumFractionDigits: 2 }).format(cent / 100);
}

export function saldoConta(c: ContaFin, movimentos: Movimento[]): number {
  if (c.natureza === 'passivo') return c.saldo_inicial_cent;
  return movimentos
    .filter((m) => m.conta_id === c.id)
    .reduce((s, m) => s + (m.tipo === 'receita' ? m.valor_cent : -m.valor_cent), c.saldo_inicial_cent);
}

export interface PatrimonioMoeda {
  moeda: string;
  ativos: number;
  passivos: number;
  liquido: number;
}

/** Património líquido por moeda: activos menos passivos, contas arquivadas fora. */
export function patrimonio(contas: ContaFin[], movimentos: Movimento[]): PatrimonioMoeda[] {
  const por = new Map<string, PatrimonioMoeda>();
  for (const c of contas.filter((x) => !x.arquivada)) {
    const p = por.get(c.moeda) ?? { moeda: c.moeda, ativos: 0, passivos: 0, liquido: 0 };
    const s = saldoConta(c, movimentos);
    if (c.natureza === 'ativo') p.ativos += s;
    else p.passivos += s;
    p.liquido = p.ativos - p.passivos;
    por.set(c.moeda, p);
  }
  return [...por.values()].sort((a, b) => a.moeda.localeCompare(b.moeda));
}

/** O mês (AAAA-MM) de um dia. */
export const mesDe = (dia: string) => dia.slice(0, 7);

/** Receitas e despesas do mês, por moeda. */
export function fluxoDoMes(contas: ContaFin[], movimentos: Movimento[], mes: string) {
  const moedaDe = new Map(contas.map((c) => [c.id, c.moeda]));
  const por = new Map<string, { moeda: string; receitas: number; despesas: number }>();
  for (const m of movimentos.filter((x) => mesDe(x.data) === mes)) {
    const moeda = moedaDe.get(m.conta_id);
    if (!moeda) continue;
    const f = por.get(moeda) ?? { moeda, receitas: 0, despesas: 0 };
    if (m.tipo === 'receita') f.receitas += m.valor_cent;
    else f.despesas += m.valor_cent;
    por.set(moeda, f);
  }
  return [...por.values()].sort((a, b) => a.moeda.localeCompare(b.moeda));
}

/** Cada orçamento com o gasto do mês nessa categoria e moeda. */
export function estadoOrcamentos(orcamentos: Orcamento[], contas: ContaFin[], movimentos: Movimento[], mes: string) {
  const moedaDe = new Map(contas.map((c) => [c.id, c.moeda]));
  return orcamentos
    .map((o) => {
      const gasto = movimentos
        .filter((m) => m.tipo === 'despesa' && m.categoria === o.categoria && mesDe(m.data) === mes && moedaDe.get(m.conta_id) === o.moeda)
        .reduce((s, m) => s + m.valor_cent, 0);
      return { ...o, gasto, restante: o.limite_cent - gasto, excedido: gasto > o.limite_cent };
    })
    .sort((a, b) => Number(b.excedido) - Number(a.excedido) || a.categoria.localeCompare(b.categoria));
}

/**
 * Progresso de uma meta. Com conta ligada (da mesma moeda), conta o saldo dela
 * (`fonte: 'conta'`); senão usa o valor que a pessoa declarou (`'declarado'`).
 */
export function progressoMeta(meta: MetaFin, contas: ContaFin[], movimentos: Movimento[]) {
  const conta = meta.conta_id ? contas.find((c) => c.id === meta.conta_id && c.moeda === meta.moeda) : undefined;
  const actual = conta ? Math.max(0, saldoConta(conta, movimentos)) : meta.actual_cent;
  return { actual, fonte: conta ? ('conta' as const) : ('declarado' as const), cumprida: actual >= meta.alvo_cent };
}
