import type { OportunidadePipeline } from './pipeline';
import { FASES_FECHADAS } from './modelo';

/**
 * MESA-01 — A mesa comercial: as contas que um bom gestor de vendas faz de
 * cabeça, feitas aqui. Previsão ponderada por fase, valor parado, propostas à
 * espera de resposta e as próximas acções por ordem. Os pesos por fase são um
 * pressuposto declarado (não uma medição) e aparecem como tal no ecrã.
 */

export const PESO_FASE: Readonly<Record<string, number>> = {
  novo: 0.1,
  qualificacao: 0.2,
  diagnostico: 0.35,
  proposta: 0.5,
  negociacao: 0.75,
};

const DIA = 86_400_000;

export interface PropostaMesa {
  readonly id: string;
  readonly projeto: string;
  readonly cliente: string;
  readonly estado: string;
  readonly moeda: string;
  readonly total: number;
  readonly actualizada: string;
}

export interface Mesa {
  readonly abertas: number;
  readonly porMoeda: readonly { moeda: string; aberto: number; ponderado: number }[];
  readonly porFase: readonly { fase: string; n: number; valor: number }[];
  readonly paradas: readonly OportunidadePipeline[];
  readonly semValor: number;
  readonly proximas: readonly OportunidadePipeline[];
  readonly taxaGanho: number | null;
  readonly propostas: {
    readonly rascunho: number;
    readonly enviada: number;
    readonly aceite: number;
    readonly recusada: number;
    readonly aEsperar: readonly (PropostaMesa & { dias: number })[];
    readonly taxaAceite: number | null;
  };
}

export function calcularMesa(
  ops: readonly OportunidadePipeline[],
  propostas: readonly PropostaMesa[],
  agora: Date,
  opcoes: { paradaDias?: number; seguimentoDias?: number } = {},
): Mesa {
  const paradaDias = opcoes.paradaDias ?? 14;
  const seguimento = opcoes.seguimentoDias ?? 3;
  const abertas = ops.filter((o) => !(FASES_FECHADAS as readonly string[]).includes(o.stage));
  const moedas = new Map<string, { aberto: number; ponderado: number }>();
  const fases = new Map<string, { n: number; valor: number }>();
  for (const o of abertas) {
    const f = fases.get(o.stage) ?? { n: 0, valor: 0 };
    f.n += 1;
    if (o.valor !== null && o.moeda) {
      f.valor += o.valor;
      const m = moedas.get(o.moeda) ?? { aberto: 0, ponderado: 0 };
      m.aberto += o.valor;
      m.ponderado += o.valor * (PESO_FASE[o.stage] ?? 0);
      moedas.set(o.moeda, m);
    }
    fases.set(o.stage, f);
  }
  const ultima = (o: OportunidadePipeline) => Date.parse(o.ultima_actividade ?? o.fase_desde ?? o.created_at);
  const paradas = abertas.filter((o) => agora.getTime() - ultima(o) > paradaDias * DIA).sort((a, b) => ultima(a) - ultima(b));
  const proximas = abertas
    .filter((o) => o.next_action_at)
    .sort((a, b) => Date.parse(a.next_action_at!) - Date.parse(b.next_action_at!))
    .slice(0, 6);
  const ganhos = ops.filter((o) => o.stage === 'ganho').length;
  const perdidos = ops.filter((o) => o.stage === 'perdido').length;
  const conta = (e: string) => propostas.filter((p) => p.estado === e).length;
  const aceite = conta('aceite');
  const recusada = conta('recusada');
  const aEsperar = propostas
    .filter((p) => p.estado === 'enviada')
    .map((p) => ({ ...p, dias: Math.floor((agora.getTime() - Date.parse(p.actualizada)) / DIA) }))
    .filter((p) => p.dias >= seguimento)
    .sort((a, b) => b.dias - a.dias);
  return {
    abertas: abertas.length,
    porMoeda: [...moedas].map(([moeda, v]) => ({ moeda, aberto: v.aberto, ponderado: Math.round(v.ponderado) })),
    porFase: ['novo', 'qualificacao', 'diagnostico', 'proposta', 'negociacao'].map((fase) => ({ fase, ...(fases.get(fase) ?? { n: 0, valor: 0 }) })),
    paradas: paradas.slice(0, 5),
    semValor: abertas.filter((o) => o.valor === null).length,
    proximas,
    taxaGanho: ganhos + perdidos ? ganhos / (ganhos + perdidos) : null,
    propostas: {
      rascunho: conta('rascunho'),
      enviada: conta('enviada'),
      aceite,
      recusada,
      aEsperar: aEsperar.slice(0, 5),
      taxaAceite: aceite + recusada ? aceite / (aceite + recusada) : null,
    },
  };
}
