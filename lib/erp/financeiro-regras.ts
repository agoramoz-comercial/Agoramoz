/** Regras puras do resumo financeiro (testadas sem base de dados). */

export interface EncomendaFin {
  id: string;
  produto_id: string;
  valor_cents: number;
  moeda: string;
  estado: string;
  deal_id: string | null;
  created_at: string;
  paga_em: string | null;
}

export interface PropostaFin {
  id: string;
  projeto: string;
  cliente: string;
  estado: string;
  moeda: string;
  total: number;
  dealId: string | null;
  actualizada: string;
}

export type Totais = Readonly<Record<string, number>>;

export interface ResumoFinanceiro {
  /** `null` quando a tabela não se lê (migração em falta ou sem servidor). */
  readonly paypal: {
    readonly recebidoCents: number;
    readonly reembolsadoCents: number;
    readonly pagas: number;
    readonly porPagar: number;
    readonly mesCents: number;
    readonly recentes: readonly EncomendaFin[];
  } | null;
  readonly propostas: {
    readonly enviadas: Totais;
    readonly aceites: Totais;
    readonly nEnviadas: number;
    readonly nAceites: number;
    /** Aceites sem oportunidade ligada: não chegam à fila «A facturar». */
    readonly aceitesSemOportunidade: readonly PropostaFin[];
    readonly abertas: readonly PropostaFin[];
  } | null;
}

function somar(t: Record<string, number>, moeda: string, v: number) {
  t[moeda] = Math.round(((t[moeda] ?? 0) + v) * 100) / 100;
}

export function resumirFinanceiro(enc: EncomendaFin[] | null, prop: PropostaFin[] | null, agora: Date = new Date()): ResumoFinanceiro {
  let paypal: ResumoFinanceiro['paypal'] = null;
  if (enc) {
    const mes = agora.toISOString().slice(0, 7);
    const pagas = enc.filter((e) => e.estado === 'paga');
    paypal = {
      recebidoCents: pagas.reduce((s, e) => s + e.valor_cents, 0),
      reembolsadoCents: enc.filter((e) => e.estado === 'reembolsada').reduce((s, e) => s + e.valor_cents, 0),
      pagas: pagas.length,
      porPagar: enc.filter((e) => e.estado === 'criada').length,
      mesCents: pagas.filter((e) => (e.paga_em ?? e.created_at).slice(0, 7) === mes).reduce((s, e) => s + e.valor_cents, 0),
      recentes: enc.filter((e) => e.estado !== 'criada' && e.estado !== 'cancelada').slice(0, 10),
    };
  }
  let propostas: ResumoFinanceiro['propostas'] = null;
  if (prop) {
    const enviadas: Record<string, number> = {};
    const aceites: Record<string, number> = {};
    let nE = 0;
    let nA = 0;
    for (const p of prop) {
      if (p.estado === 'enviada') {
        somar(enviadas, p.moeda, p.total);
        nE++;
      } else if (p.estado === 'aceite') {
        somar(aceites, p.moeda, p.total);
        nA++;
      }
    }
    propostas = {
      enviadas,
      aceites,
      nEnviadas: nE,
      nAceites: nA,
      aceitesSemOportunidade: prop.filter((p) => p.estado === 'aceite' && !p.dealId),
      abertas: prop.filter((p) => p.estado === 'enviada' || p.estado === 'aceite').slice(0, 12),
    };
  }
  return { paypal, propostas };
}

/** «1 735 000 MZN · 1 200 USD». */
export function formatarTotais(t: Totais): string {
  const partes = Object.entries(t)
    .filter(([, v]) => v > 0)
    .map(([m, v]) => `${String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ${m}`);
  return partes.length ? partes.join(' · ') : '—';
}
