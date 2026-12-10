import { inicioSemana, somarDias } from './validacao';
import type { Habito, Objetivo, Registo, Tarefa } from './painel';
import { estadoOrcamentos, fluxoDoMes, mesDe, type ContaFin, type Movimento, type Orcamento } from './riqueza';

/**
 * MATRIX-50 — Fase 5: inteligência explicável. Tudo aqui é puro e determinístico:
 * cada conselho nasce de uma regra com nome e mostra os números que a ativaram.
 * Não há modelo de IA, não há previsão escondida: a pessoa vê porquê.
 */

export type Nivel = 'alto' | 'medio' | 'baixo';
export type Area = 'hoje' | 'objetivos' | 'habitos' | 'dinheiro' | 'aprender' | 'revisao';

export interface Conselho {
  /** Identificador estável da regra (R01…), mostrado à pessoa. */
  regra: string;
  nivel: Nivel;
  area: Area;
  /** Valores que entram no texto e na explicação. */
  v: Record<string, string | number>;
  /** Para onde ir para agir. */
  ir: string;
}

export interface DadosCoach {
  hoje: string;
  objetivos: Objetivo[];
  /** Tarefas por fazer (feita_em nulo). */
  abertas: Tarefa[];
  habitos: Habito[];
  /** Registos dos últimos 14 dias. */
  registos: Registo[];
  contas: ContaFin[];
  movimentos: Movimento[];
  orcamentos: Orcamento[];
  /** Materiais de estudo: estado e data alvo. */
  materiais: { titulo: string; estado: string; data_alvo: string | null; total: number; feito: number }[];
  /** Dias com sessão de estudo nos últimos 14 dias. */
  diasEstudo: string[];
  cartoesDevidos: number;
  /** Segunda-feira das revisões semanais guardadas (recentes). */
  revisoes: string[];
}

const ABERTOS = new Set(['DRAFT', 'ACTIVE', 'PAUSED', 'BLOCKED', 'UNDER_REVIEW']);
const PESO: Record<Nivel, number> = { alto: 0, medio: 1, baixo: 2 };

/** Diferença em dias entre duas datas AAAA-MM-DD (b − a). */
export function diasEntre(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/**
 * As regras do coach. Cada uma é pequena, testada e independente.
 * Devolve os conselhos por gravidade (alto primeiro), no máximo `max`.
 */
export function coach(d: DadosCoach, max = 6): Conselho[] {
  const out: Conselho[] = [];
  const { hoje } = d;

  // R01 — tarefas atrasadas acumuladas: a missão está grande demais.
  const atrasadas = d.abertas.filter((t) => t.data !== null && t.data < hoje).length;
  if (atrasadas >= 3) out.push({ regra: 'R01', nivel: atrasadas >= 7 ? 'alto' : 'medio', area: 'hoje', v: { atrasadas }, ir: '/matrix/app#hoje' });

  // R02 — objetivo ativo sem nenhuma tarefa por fazer: falta o próximo passo.
  const comTarefa = new Set(d.abertas.map((t) => t.objetivo_id).filter(Boolean));
  for (const o of d.objetivos.filter((k) => k.estado === 'ACTIVE' && !comTarefa.has(k.id)).slice(0, 2)) {
    out.push({ regra: 'R02', nivel: o.prioridade === 1 ? 'alto' : 'medio', area: 'objetivos', v: { titulo: o.titulo }, ir: '/matrix/app#objetivos' });
  }

  // R03 — objetivo com data alvo a menos de 14 dias (ou já passada) e ainda aberto.
  for (const o of d.objetivos.filter((k) => ABERTOS.has(k.estado) && k.data_alvo).slice(0, 50)) {
    const faltam = diasEntre(hoje, o.data_alvo!);
    if (faltam <= 14) {
      out.push({ regra: 'R03', nivel: faltam < 0 ? 'alto' : 'medio', area: 'objetivos', v: { titulo: o.titulo, faltam }, ir: '/matrix/app#objetivos' });
    }
  }

  // R04 — hábito abaixo de metade da meta nas duas últimas semanas completas.
  const inicio = somarDias(inicioSemana(hoje), -14);
  const fim = somarDias(inicioSemana(hoje), -1);
  for (const h of d.habitos.filter((k) => k.activo)) {
    const feitos = d.registos.filter((r) => r.habito_id === h.id && r.dia >= inicio && r.dia <= fim).length;
    const meta = h.vezes_semana * 2;
    if (feitos * 2 < meta) {
      out.push({ regra: 'R04', nivel: feitos === 0 ? 'medio' : 'baixo', area: 'habitos', v: { nome: h.nome, feitos, meta, vezes: h.vezes_semana }, ir: '/matrix/app#habitos' });
    }
  }

  // R05 — orçamento passado neste mês.
  const mes = mesDe(hoje);
  for (const o of estadoOrcamentos(d.orcamentos, d.contas, d.movimentos, mes).filter((k) => k.excedido)) {
    out.push({ regra: 'R05', nivel: 'alto', area: 'dinheiro', v: { categoria: o.categoria, moeda: o.moeda, excesso: o.gasto - o.limite_cent }, ir: '/matrix/app/dinheiro#orcamentos' });
  }

  // R06 — despesas maiores do que receitas no mês (por moeda), só depois do dia 10.
  if (Number(hoje.slice(8, 10)) >= 10) {
    for (const f of fluxoDoMes(d.contas, d.movimentos, mes).filter((k) => k.despesas > k.receitas && k.receitas > 0)) {
      out.push({ regra: 'R06', nivel: 'medio', area: 'dinheiro', v: { moeda: f.moeda, defice: f.despesas - f.receitas }, ir: '/matrix/app/dinheiro' });
    }
  }

  // R07 — muitos cartões à espera: a repetição espaçada só funciona em dia.
  if (d.cartoesDevidos >= 20) out.push({ regra: 'R07', nivel: d.cartoesDevidos >= 60 ? 'alto' : 'medio', area: 'aprender', v: { cartoes: d.cartoesDevidos }, ir: '/matrix/app/aprender#revisao' });

  // R08 — material a estudar sem nenhuma sessão nos últimos 7 dias.
  const aEstudar = d.materiais.filter((m) => m.estado === 'a_estudar');
  const estudouSemana = d.diasEstudo.some((k) => k > somarDias(hoje, -7));
  if (aEstudar.length > 0 && !estudouSemana) out.push({ regra: 'R08', nivel: 'medio', area: 'aprender', v: { materiais: aEstudar.length }, ir: '/matrix/app/aprender#biblioteca' });

  // R09 — material com data alvo passada e por acabar.
  for (const m of d.materiais.filter((k) => k.estado !== 'concluido' && k.data_alvo && k.data_alvo < hoje && k.feito < k.total).slice(0, 2)) {
    out.push({ regra: 'R09', nivel: 'baixo', area: 'aprender', v: { titulo: m.titulo, falta: m.total - m.feito }, ir: '/matrix/app/aprender#biblioteca' });
  }

  // R10 — a semana passada ficou sem revisão. Só para quem já tinha objetivos
  // antes desta semana: uma conta nova não deve nada à semana passada.
  const passada = somarDias(inicioSemana(hoje), -7);
  if (d.objetivos.some((o) => o.criado_em.slice(0, 10) < inicioSemana(hoje)) && !d.revisoes.includes(passada) && !d.revisoes.includes(inicioSemana(hoje))) {
    out.push({ regra: 'R10', nivel: 'baixo', area: 'revisao', v: { semana: passada }, ir: '/matrix/app#revisao' });
  }

  return out.sort((a, b) => PESO[a.nivel] - PESO[b.nivel]).slice(0, max);
}

/* ---------------- Simulador de poupança ---------------- */

export interface Simulacao {
  final: number;
  depositado: number;
  juros: number;
  /** Saldo no fim de cada ano (cêntimos). */
  porAno: number[];
}

export const LIMITES_SIM = { maxCent: 1e14, maxTaxa: 50, maxAnos: 50 } as const;

/**
 * Juros compostos mensais com depósito no fim de cada mês.
 * `taxaAnual` em percentagem (ex.: 8 = 8 % ao ano). Valores em cêntimos.
 */
export function simularPoupanca(p: { inicial: number; mensal: number; taxaAnual: number; anos: number }): Simulacao {
  const r = p.taxaAnual / 100 / 12;
  let saldo = p.inicial;
  const porAno: number[] = [];
  for (let m = 1; m <= p.anos * 12; m++) {
    saldo = saldo * (1 + r) + p.mensal;
    if (m % 12 === 0) porAno.push(Math.round(saldo));
  }
  const final = Math.round(saldo);
  const depositado = p.inicial + p.mensal * p.anos * 12;
  return { final, depositado, juros: final - depositado, porAno };
}

/** Meses até chegar ao alvo, ou `null` se não chegar em 100 anos. */
export function mesesAteMeta(p: { actual: number; mensal: number; taxaAnual: number; alvo: number }): number | null {
  if (p.actual >= p.alvo) return 0;
  const r = p.taxaAnual / 100 / 12;
  let saldo = p.actual;
  for (let m = 1; m <= 1200; m++) {
    saldo = saldo * (1 + r) + p.mensal;
    if (saldo >= p.alvo) return m;
  }
  return null;
}

/* ---------------- Análise: séries semanais e mensais ---------------- */

/** As segundas-feiras das últimas `n` semanas, da mais antiga à actual. */
export function semanas(hoje: string, n: number): string[] {
  const actual = inicioSemana(hoje);
  return Array.from({ length: n }, (_, i) => somarDias(actual, (i - n + 1) * 7));
}

/** Contagem por semana de uma lista de dias. */
export function porSemana(dias: string[], inicios: string[]): number[] {
  const conta = new Map(inicios.map((s) => [s, 0]));
  for (const d of dias) {
    const s = inicioSemana(d);
    if (conta.has(s)) conta.set(s, conta.get(s)! + 1);
  }
  return inicios.map((s) => conta.get(s)!);
}

/** Soma por semana de valores com dia. */
export function somaPorSemana(itens: { dia: string; valor: number }[], inicios: string[]): number[] {
  const soma = new Map(inicios.map((s) => [s, 0]));
  for (const k of itens) {
    const s = inicioSemana(k.dia);
    if (soma.has(s)) soma.set(s, soma.get(s)! + k.valor);
  }
  return inicios.map((s) => soma.get(s)!);
}

/**
 * Cumprimento dos hábitos por semana, em percentagem (0–100), contra a meta
 * dos hábitos ativos hoje. `null` quando não há meta.
 */
export function cumprimentoHabitos(habitos: Habito[], registos: Registo[], inicios: string[]): (number | null)[] {
  const activos = habitos.filter((h) => h.activo);
  const meta = activos.reduce((s, h) => s + h.vezes_semana, 0);
  if (meta === 0) return inicios.map(() => null);
  const ids = new Set(activos.map((h) => h.id));
  const feitos = porSemana(registos.filter((r) => ids.has(r.habito_id)).map((r) => r.dia), inicios);
  return feitos.map((f) => Math.min(100, Math.round((f / meta) * 100)));
}

/** Os últimos `n` meses (AAAA-MM), do mais antigo ao actual. */
export function meses(hoje: string, n: number): string[] {
  const [a, m] = hoje.split('-').map(Number) as [number, number];
  return Array.from({ length: n }, (_, i) => {
    const t = a * 12 + (m - 1) - (n - 1 - i);
    return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
  });
}

/** Receitas e despesas por mês para uma moeda. */
export function fluxoMensal(contas: ContaFin[], movimentos: Movimento[], moeda: string, lista: string[]) {
  return lista.map((mes) => {
    const f = fluxoDoMes(contas, movimentos, mes).find((k) => k.moeda === moeda);
    return { mes, receitas: f?.receitas ?? 0, despesas: f?.despesas ?? 0 };
  });
}

/** A moeda com mais movimentos (a que interessa mostrar primeiro). */
export function moedaPrincipal(contas: ContaFin[], movimentos: Movimento[]): string | null {
  const moedaDe = new Map(contas.map((c) => [c.id, c.moeda]));
  const conta = new Map<string, number>();
  for (const m of movimentos) {
    const k = moedaDe.get(m.conta_id);
    if (k) conta.set(k, (conta.get(k) ?? 0) + 1);
  }
  return [...conta.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
}

/** Os campos do simulador, como chegam do formulário (GET). */
export interface PedidoSimulacao {
  inicial: number;
  mensal: number;
  taxaAnual: number;
  anos: number;
  alvo: number | null;
}

/**
 * Lê o simulador a partir dos parâmetros. Vazio conta como zero (alvo vazio
 * fica sem alvo). Devolve `null` se algum valor for inválido.
 */
export function lerSimulacao(p: { inicial: string; mensal: string; taxa: string; anos: string; alvo: string }, lerValor: (s: string) => number | null): PedidoSimulacao | null {
  const dinheiro = (s: string) => (s.trim() === '' || /^0+([.,]0*)?$/.test(s.trim()) ? 0 : lerValor(s));
  const inicial = dinheiro(p.inicial);
  const mensal = dinheiro(p.mensal);
  const alvo = p.alvo.trim() === '' ? null : lerValor(p.alvo);
  const taxaTxt = p.taxa.trim().replace(',', '.');
  const taxaAnual = taxaTxt === '' ? 0 : /^\d{1,2}(\.\d{1,2})?$/.test(taxaTxt) ? Number(taxaTxt) : NaN;
  const anos = /^\d{1,2}$/.test(p.anos.trim()) ? Number(p.anos.trim()) : NaN;
  if (inicial === null || mensal === null || (p.alvo.trim() !== '' && alvo === null)) return null;
  if (!(taxaAnual >= 0 && taxaAnual <= LIMITES_SIM.maxTaxa) || !(anos >= 1 && anos <= LIMITES_SIM.maxAnos)) return null;
  if (inicial > LIMITES_SIM.maxCent || mensal > LIMITES_SIM.maxCent || inicial + mensal === 0) return null;
  return { inicial, mensal, taxaAnual, anos, alvo };
}
