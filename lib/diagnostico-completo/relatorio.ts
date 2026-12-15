import { metaReversa, pontoEquilibrio } from '@/lib/agentes/calculos';
import { AREAS, CAMPOS, numero, type Respostas } from './modelo';

/**
 * O documento que o cliente recebe, gerado só a partir das respostas da
 * entrevista. Estrutura do M03 §007–§008: perfil, base, notas por área,
 * gargalo, viabilidade, alarmes, decisões e plano de 90 dias, lacunas e
 * confiança. Cada número leva a etiqueta da sua origem.
 */

export type Etiqueta = 'DECLARADO' | 'CALCULADO' | 'AVALIAÇÃO';

export interface Indicador {
  readonly rotulo: string;
  readonly valor: string;
  readonly etiqueta: Etiqueta;
}

export interface Relatorio {
  readonly empresa: string;
  readonly data: string;
  readonly moeda: string;
  readonly conclusao: string;
  readonly perfil: readonly [string, string][];
  readonly indicadores: readonly Indicador[];
  readonly notas: readonly { area: string; nota: number | null }[];
  readonly gargalo: string | null;
  readonly viabilidade: { veredicto: string; razao: string; linhas: readonly string[] } | null;
  readonly equilibrio: readonly string[] | null;
  readonly alarmes: readonly string[];
  readonly decisoes: readonly { decisao: string; responsavel: string; indicador: string }[];
  readonly plano: readonly { fase: string; foco: string }[];
  readonly notasChamada: readonly [string, string][];
  readonly lacunas: readonly string[];
  readonly confianca: 'ALTA' | 'MÉDIA' | 'BAIXA';
}

const fmt = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const pct = (v: string | undefined) => {
  const n = numero(v);
  return n === null ? null : n > 1 ? n / 100 : n;
};

const VEREDICTO_PT: Record<string, string> = {
  ACHIEVABLE: 'ALCANÇÁVEL',
  'ACHIEVABLE WITH CHANGES': 'ALCANÇÁVEL COM MUDANÇAS',
  'HIGH RISK': 'ALTO RISCO',
  'NOT CURRENTLY FEASIBLE': 'NÃO VIÁVEL HOJE',
  'INSUFFICIENT EVIDENCE': 'EVIDÊNCIA INSUFICIENTE',
};

export function gerarRelatorio(r: Respostas, empresa: string, data: Date = new Date()): Relatorio {
  const moeda = r.moeda ?? 'MZN';
  const m = (v: number) => `${fmt(v)} ${moeda}`;
  const ind: Indicador[] = [];
  const receita = numero(r.receitaMes);
  const margem = pct(r.margemBruta);
  const caixa = numero(r.caixa);
  const queima = numero(r.queimaMes);
  const ticket = numero(r.ticket);
  const fixos = numero(r.fixosMes);
  if (receita !== null) ind.push({ rotulo: 'Receita mensal', valor: m(receita), etiqueta: 'DECLARADO' });
  if (margem !== null) ind.push({ rotulo: 'Margem bruta', valor: `${Math.round(margem * 100)}%`, etiqueta: 'DECLARADO' });
  if (caixa !== null) ind.push({ rotulo: 'Caixa hoje', valor: m(caixa), etiqueta: 'DECLARADO' });
  const runway = caixa !== null && queima ? caixa / queima : null;
  if (runway !== null) ind.push({ rotulo: 'Meses de caixa (runway)', valor: runway.toFixed(1), etiqueta: 'CALCULADO' });
  if (ticket !== null) ind.push({ rotulo: 'Valor médio por venda', valor: m(ticket), etiqueta: 'DECLARADO' });
  const clientes = numero(r.clientesActivos);
  if (clientes !== null) ind.push({ rotulo: 'Clientes activos', valor: fmt(clientes), etiqueta: 'DECLARADO' });

  const notas = AREAS.map(([id, area]) => ({ area, nota: numero(r[`nota_${id}`]) }));
  const avaliadas = notas.filter((n) => n.nota !== null) as { area: string; nota: number }[];
  const pior = avaliadas.length ? avaliadas.reduce((a, b) => (b.nota < a.nota ? b : a)) : null;

  // Viabilidade (Track A) só com os dados todos — senão é lacuna, não palpite.
  let viabilidade: Relatorio['viabilidade'] = null;
  const meta = numero(r.metaReceita);
  const fecho = pct(r.fecho);
  const qual = pct(r.qualificacao);
  if (meta && ticket && fecho && qual) {
    const c = metaReversa({
      meta,
      preco: ticket,
      fecho,
      qualificacao: qual,
      horizonteDias: numero(r.horizonteDias) ?? 90,
      cicloDias: numero(r.cicloDias) ?? 0,
      capacidadeEntregaMes: numero(r.capacidadeMes) ?? undefined,
      capacidadeLeadsMes: numero(r.leadsMes) ?? undefined,
    });
    const v = String((c.dados as { veredicto: string }).veredicto);
    viabilidade = { veredicto: VEREDICTO_PT[v] ?? v, razao: (c.linhas.at(-1) ?? '').split(' — ')[1] ?? '', linhas: c.linhas.slice(0, -1) };
  }
  let equilibrio: readonly string[] | null = null;
  if (fixos && ticket && margem !== null && margem > 0) {
    equilibrio = pontoEquilibrio({ fixos, preco: ticket, custoVariavel: ticket * (1 - margem) }).linhas;
  }

  // Sinais de alarme do M03 §009 que as respostas permitem verificar.
  const alarmes: string[] = [];
  if (runway !== null && runway < 2) alarmes.push(`Caixa para menos de 60 dias (${runway.toFixed(1)} meses) sem plano conhecido.`);
  if (r.impostosAtraso === 'Sim') alarmes.push('Impostos, salários ou contribuições em atraso.');
  if (r.licencas === 'Não') alarmes.push('Actividade sem as licenças ou obrigações regulatórias em dia.');
  if (margem !== null && margem < 0) alarmes.push('Margem bruta negativa na oferta principal.');
  const maior = pct(r.maiorCliente);
  if (maior !== null && maior > 0.5) alarmes.push(`Um só cliente pesa ${Math.round(maior * 100)}% da receita.`);

  const decisoes = [1, 2, 3]
    .map((n) => ({ decisao: r[`decisao${n}`] ?? '', responsavel: r[`responsavel${n}`] ?? 'por definir', indicador: r[`indicador${n}`] ?? 'por definir' }))
    .filter((d) => d.decisao);
  const plano = decisoes.length
    ? [
        { fase: 'Dias 1–30', foco: `Arrancar: ${decisoes[0]!.decisao}` },
        { fase: 'Dias 31–60', foco: decisoes[1] ? `Consolidar e lançar: ${decisoes[1].decisao}` : 'Medir a primeira decisão e corrigir o rumo.' },
        { fase: 'Dias 61–90', foco: decisoes[2] ? `Escalar: ${decisoes[2].decisao}` : 'Escalar o que funcionou e rever metas.' },
      ]
    : [];

  const base = CAMPOS.filter((c) => c.base);
  const emFalta = base.filter((c) => !r[c.id]);
  const cobertura = 1 - emFalta.length / base.length;
  const confianca = cobertura >= 0.85 ? 'ALTA' : cobertura >= 0.6 ? 'MÉDIA' : 'BAIXA';

  const conclusao = pior
    ? `O gargalo principal está em ${pior.area.toLowerCase()} (${pior.nota}/5)${decisoes.length ? `; a primeira decisão é: ${decisoes[0]!.decisao}` : ''}.`
    : 'A avaliação das 8 áreas ficou por fazer; o gargalo ainda não está identificado.';

  return {
    empresa,
    data: data.toLocaleDateString('pt-PT', { timeZone: 'Africa/Maputo' }),
    moeda,
    conclusao,
    perfil: (
      [
        ['Sector e mercado', r.sector],
        ['Decisor', r.decisor],
        ['O que vende e a quem', r.proposta],
        ['Fase', r.fase],
        ['Objectivo a 180 dias', r.objectivo],
        ['Restrições', r.urgencia],
      ] as [string, string | undefined][]
    ).filter((x): x is [string, string] => !!x[1]),
    indicadores: ind,
    notas,
    gargalo: pior?.area ?? null,
    viabilidade,
    equilibrio,
    alarmes,
    decisoes,
    plano,
    notasChamada: (
      [
        ['Forças', r.forcas],
        ['Riscos', r.riscos],
        ['Porque compram e porque se perde', r.porqueCompram],
        ['Dependências e processos', r.dependencias],
        ['Notas', r.notas],
      ] as [string, string | undefined][]
    ).filter((x): x is [string, string] => !!x[1]),
    lacunas: emFalta.map((c) => c.rotulo),
    confianca,
  };
}
