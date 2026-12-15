/**
 * N3-CALC-01 — As calculadoras do ZABATAINA 3000 (`scripts/finance.py`),
 * passadas a TypeScript com as MESMAS fórmulas, para os agentes as chamarem no
 * servidor. Puras e determinísticas: o agente pede, o código calcula, e a
 * resposta mostra a fórmula. Um número calculado aqui é ESTIMATE (depende dos
 * dados de entrada), nunca VERIFIED.
 */

export interface Calculo {
  readonly titulo: string;
  readonly linhas: readonly string[];
  readonly dados: Readonly<Record<string, unknown>>;
}

const n = (v: number, casas = 0) => v.toLocaleString('en-US', { maximumFractionDigits: casas, minimumFractionDigits: casas }).replace(/,/g, ' ');
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

export const VEREDICTOS = ['ACHIEVABLE', 'ACHIEVABLE WITH CHANGES', 'HIGH RISK', 'NOT CURRENTLY FEASIBLE'] as const;

/** Track A — engenharia reversa da receita (cmd_reverse). */
export function metaReversa(a: {
  meta: number;
  base?: number;
  preco: number;
  fecho: number;
  qualificacao: number;
  horizonteDias: number;
  cicloDias?: number;
  rampaDias?: number;
  capacidadeEntregaMes?: number;
  capacidadeLeadsMes?: number;
  capacidadeVendasMes?: number;
}): Calculo {
  const base = a.base ?? 0;
  const ciclo = a.cicloDias ?? 0;
  const rampa = a.rampaDias ?? 0;
  const gap = a.meta - base;
  const vendas = Math.ceil(gap / a.preco);
  const opps = Math.ceil(vendas / a.fecho);
  const leads = Math.ceil(opps / a.qualificacao);
  const janela = a.horizonteDias - ciclo - rampa;
  let veredicto: string;
  let razao: string;
  let porMes: { vendas: number; oportunidades: number; leads: number } | null = null;
  if (janela <= 0) {
    veredicto = 'NOT CURRENTLY FEASIBLE';
    razao = 'o ciclo de venda + rampa excedem o horizonte';
  } else {
    const meses = janela / 30.4375;
    porMes = { vendas: vendas / meses, oportunidades: opps / meses, leads: leads / meses };
    const testes: [string, number][] = [];
    if (a.capacidadeEntregaMes) testes.push(['entrega', porMes.vendas / a.capacidadeEntregaMes]);
    if (a.capacidadeLeadsMes) testes.push(['geração de leads', porMes.leads / a.capacidadeLeadsMes]);
    if (a.capacidadeVendasMes) testes.push(['capacidade comercial', porMes.oportunidades / a.capacidadeVendasMes]);
    if (!testes.length) {
      veredicto = 'INSUFFICIENT EVIDENCE';
      razao = 'sem dados de capacidade (entrega, leads ou vendas por mês)';
    } else {
      const [nome, r] = testes.reduce((m, x) => (x[1] > m[1] ? x : m));
      veredicto = r <= 1 ? VEREDICTOS[0] : r <= 1.5 ? VEREDICTOS[1] : r <= 3 ? VEREDICTOS[2] : VEREDICTOS[3];
      razao = `restrição dominante: ${nome} precisa de ${r.toFixed(1)}× a capacidade actual`;
    }
  }
  const linhas = [
    `Gap = meta − base = ${n(a.meta)} − ${n(base)} = ${n(gap)}`,
    `Vendas = ⌈gap ÷ preço⌉ = ⌈${n(gap)} ÷ ${n(a.preco)}⌉ = ${vendas}`,
    `Oportunidades = ⌈vendas ÷ taxa de fecho⌉ = ⌈${vendas} ÷ ${a.fecho}⌉ = ${opps}`,
    `Leads = ⌈oportunidades ÷ taxa de qualificação⌉ = ⌈${opps} ÷ ${a.qualificacao}⌉ = ${leads}`,
    `Janela útil = horizonte − ciclo − rampa = ${a.horizonteDias} − ${ciclo} − ${rampa} = ${janela} dias`,
    ...(porMes ? [`Por mês: ${porMes.vendas.toFixed(1)} vendas · ${porMes.oportunidades.toFixed(1)} oportunidades · ${porMes.leads.toFixed(1)} leads`] : []),
    `VEREDICTO: ${veredicto} — ${razao}`,
  ];
  return { titulo: 'Track A — engenharia reversa da receita', linhas, dados: { gap, vendas, oportunidades: opps, leads, janela, porMes, veredicto } };
}

/** Track B — receita necessária para um lucro líquido (cmd_netprofit). */
export function lucroLiquido(a: { lucro: number; imposto: number; margemContribuicao: number; fixosMes: number; meses: number; juros?: number }): Calculo {
  const fixos = a.fixosMes * a.meses;
  const juros = a.juros ?? 0;
  const antesImposto = a.lucro / (1 - a.imposto);
  const receita = (antesImposto + fixos + juros) / a.margemContribuicao;
  return {
    titulo: 'Track B — receita para o lucro líquido',
    linhas: [
      'Receita = (lucro ÷ (1 − imposto) + custos fixos + juros) ÷ margem de contribuição',
      `= (${n(a.lucro)} ÷ ${(1 - a.imposto).toFixed(2)} + ${n(fixos)} + ${n(juros)}) ÷ ${a.margemContribuicao}`,
      `= ${n(receita)} (margem líquida implícita ${pct(a.lucro / receita)})`,
      'Tratamento fiscal simplificado: confirmar com um contabilista certificado.',
    ],
    dados: { receita, fixos, margemLiquida: a.lucro / receita },
  };
}

/** Economia unitária (cmd_unit). */
export function economiaUnitaria(a: {
  preco: number;
  custoVariavel: number;
  cac?: number;
  churn?: number;
  vida?: number;
  arpu?: number;
  runway?: number;
}): Calculo {
  const contrib = a.preco - a.custoVariavel;
  const mc = contrib / a.preco;
  const vida = a.vida ?? (a.churn ? 1 / a.churn : undefined);
  if (vida === undefined) throw new Error('Indique a vida do cliente (períodos) ou o churn por período.');
  const arpu = a.arpu ?? a.preco;
  const ltv = arpu * mc * vida;
  const razao = a.cac ? ltv / a.cac : null;
  const payback = a.cac ? a.cac / (arpu * mc) : null;
  const saude = razao !== null && razao >= 3 ? 'HEALTHY' : razao !== null && razao < 1.5 ? 'WARNING' : 'WATCH';
  const escalar = contrib > 0 && (payback === null || a.runway === undefined || payback <= a.runway);
  const linhas = [
    `Contribuição/unidade = preço − custo variável = ${n(a.preco)} − ${n(a.custoVariavel)} = ${n(contrib)} (${pct(mc)})`,
    `Vida = ${a.vida ? 'indicada' : '1 ÷ churn'} = ${vida.toFixed(1)} períodos`,
    `LTV = ARPU × MC × vida = ${n(arpu)} × ${mc.toFixed(2)} × ${vida.toFixed(1)} = ${n(ltv)}`,
  ];
  if (a.cac)
    linhas.push(
      `LTV:CAC = ${n(ltv)} ÷ ${n(a.cac)} = ${razao!.toFixed(2)} → ${saude} (referência: ≥3 saudável, <1,5 alerta; ajustar ao sector)`,
      `Payback do CAC = CAC ÷ (ARPU × MC) = ${payback!.toFixed(1)} períodos`,
    );
  if (!escalar) linhas.push('REGRA: não escalar — contribuição negativa ou payback maior que a pista de caixa.');
  return { titulo: 'Economia unitária', linhas, dados: { contribuicao: contrib, margem: mc, vida, ltv, ltvCac: razao, payback, saude, escalar } };
}

/** Ponto de equilíbrio (cmd_breakeven). */
export function pontoEquilibrio(a: { fixos: number; preco: number; custoVariavel: number }): Calculo {
  const cu = a.preco - a.custoVariavel;
  if (cu <= 0)
    return {
      titulo: 'Ponto de equilíbrio',
      linhas: ['Contribuição por unidade ≤ 0: impossível chegar ao equilíbrio a este preço.'],
      dados: { possivel: false },
    };
  const unidades = a.fixos / cu;
  return {
    titulo: 'Ponto de equilíbrio',
    linhas: [`Unidades = fixos ÷ (preço − variável) = ${n(a.fixos)} ÷ ${n(cu)} = ${n(unidades, 1)}`, `Receita no equilíbrio = ${n(unidades * a.preco)}`],
    dados: { possivel: true, unidades, receita: unidades * a.preco },
  };
}

/** Crescimento mensal composto necessário (cmd_growth). */
export function crescimentoNecessario(a: { actualMes: number; metaMes: number; meses: number }): Calculo {
  const g = (a.metaMes / a.actualMes) ** (1 / a.meses) - 1;
  const nivel = g > 0.3 ? 'extremo — HIGH RISK salvo histórico que o suporte' : g > 0.1 ? 'ambicioso' : 'moderado';
  return {
    titulo: 'Crescimento necessário',
    linhas: [`g = (meta ÷ actual)^(1/meses) − 1 = (${n(a.metaMes)} ÷ ${n(a.actualMes)})^(1/${a.meses}) − 1 = ${pct(g)} por mês → ${nivel}`],
    dados: { cmgr: g, nivel },
  };
}

type Tripla = readonly [number, number, number];
const tripla = (v: number | readonly number[]): Tripla => {
  const a = typeof v === 'number' ? [v] : v;
  if (a.length === 1) return [a[0]!, a[0]!, a[0]!];
  if (a.length !== 3) throw new Error('Cada factor leva 1 ou 3 valores: conservador, base, optimista.');
  return [a[0]!, a[1]!, a[2]!];
};

/** Três cenários + sensibilidade (cmd_scenarios). Receita/mês = leads × qualificação × fecho × preço. */
export function cenarios(a: {
  leads: number | readonly number[];
  qualificacao: number | readonly number[];
  fecho: number | readonly number[];
  preco: number | readonly number[];
  meses: number;
  oscilacao?: number;
}): Calculo {
  const f = { leads: tripla(a.leads), qualificacao: tripla(a.qualificacao), fecho: tripla(a.fecho), preco: tripla(a.preco) };
  const sw = a.oscilacao ?? 0.2;
  const rec = (i: 0 | 1 | 2, sub?: Partial<Record<keyof typeof f, number>>) => {
    const v = { leads: f.leads[i], qualificacao: f.qualificacao[i], fecho: f.fecho[i], preco: f.preco[i], ...sub };
    return v.leads * v.qualificacao * v.fecho * v.preco;
  };
  const nomes = ['conservador', 'base', 'optimista'] as const;
  const mensal = { conservador: rec(0), base: rec(1), optimista: rec(2) };
  const sens = (Object.keys(f) as (keyof typeof f)[])
    .map((k) => ({ factor: k, baixo: rec(1, { [k]: f[k][1] * (1 - sw) }) * a.meses, alto: rec(1, { [k]: f[k][1] * (1 + sw) }) * a.meses }))
    .sort((x, y) => Math.abs(y.alto - y.baixo) - Math.abs(x.alto - x.baixo));
  return {
    titulo: 'Cenários (receita = leads × qualificação × fecho × preço)',
    linhas: [
      ...nomes.map((k) => `${k}: ${n(mensal[k])}/mês → ${n(mensal[k] * a.meses)} em ${a.meses} meses`),
      `Sensibilidade (±${Math.round(sw * 100)}% em cada factor, total no horizonte):`,
      ...sens.map((s) => `  ${s.factor}: ${n(s.baixo)} … ${n(s.alto)}`),
      'Invalidação: um factor abaixo do valor conservador 2 semanas seguidas → refazer a previsão.',
    ],
    dados: { mensal, sensibilidade: sens },
  };
}
