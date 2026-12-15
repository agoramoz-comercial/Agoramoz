import { REFERENCIAS } from '@/content/agentes/referencias';

/**
 * N3-PIL-01 — Os agentes-piloto de nível 3 (Fase A). Cada um é um pacote:
 *   nível 1 — o contrato (agentes-dados.ts: papel, objectivo);
 *   nível 2 — as regras e a forma da resposta (mensagensAgente);
 *   nível 3 — as SUAS ferramentas e as SUAS referências (os módulos ZABATAINA
 *             da área), que o agente escolhe ler/chamar só quando precisa.
 */

export interface PacoteN3 {
  readonly agente: string;
  readonly ferramentas: readonly string[];
  /** Módulos ZABATAINA da área (content/agentes/referencias.ts). */
  readonly referencias: readonly string[];
  /** O que este agente faz de forma diferente, em uma linha (mostrado na consola). */
  readonly resumo: string;
}

export const PILOTOS: readonly PacoteN3[] = [
  {
    agente: 'AG-01',
    ferramentas: ['factos_casa', 'crm_pipeline', 'facturacao_pendente', 'loja_vendas', 'crm_organizacoes', 'pesquisa_web'],
    referencias: ['M20'],
    resumo: 'Lê o estado real da casa (pipeline, facturação, loja) antes de encaminhar ou planear.',
  },
  {
    agente: 'AG-07',
    ferramentas: [
      'factos_casa',
      'crm_pipeline',
      'facturacao_pendente',
      'loja_vendas',
      'calc_meta_reversa',
      'calc_lucro_liquido',
      'calc_economia_unitaria',
      'calc_ponto_equilibrio',
      'calc_crescimento',
      'calc_cenarios',
    ],
    referencias: ['M06'],
    resumo: 'Calcula com as fórmulas do ZABATAINA (Tracks A–D, unit economics, cenários) em vez de estimar de cabeça.',
  },
  {
    agente: 'AG-15',
    ferramentas: ['factos_casa', 'crm_pipeline', 'crm_organizacoes', 'facturacao_pendente', 'paginas_amarelas', 'pesquisa_web', 'calc_meta_reversa'],
    referencias: ['M10'],
    resumo: 'Lê o pipeline real, procura empresas e calcula quantos leads são precisos para a meta.',
  },
];

export const pacoteDe = (id: string): PacoteN3 | undefined => PILOTOS.find((p) => p.agente === id);

export interface Seccao {
  readonly id: string;
  readonly titulo: string;
  readonly texto: string;
}

/** Um módulo partido nas suas secções («## SECTION 003 — …» → M06.003). */
export function seccoes(modulo: string): Seccao[] {
  const t = REFERENCIAS[modulo];
  if (!t) return [];
  const partes = t.split(/^(?=## SECTION )/m).slice(1);
  return partes.map((p) => {
    const m = /^## SECTION (\d+)\s*[—-]\s*(.+)$/m.exec(p);
    return { id: `${modulo}.${m?.[1] ?? '?'}`, titulo: (m?.[2] ?? '').trim(), texto: p.trim() };
  });
}

/** O índice que o agente vê (nível 1 das referências): só ids e títulos. */
export function indiceReferencias(p: PacoteN3): string {
  return p.referencias.flatMap((m) => seccoes(m).map((s) => `${s.id} — ${s.titulo}`)).join('\n');
}

export function lerSeccao(p: PacoteN3, id: string): Seccao | undefined {
  const modulo = id.split('.')[0]!;
  if (!p.referencias.includes(modulo)) return undefined;
  return seccoes(modulo).find((s) => s.id === id);
}
