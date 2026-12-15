/**
 * MEM-02 — A memória de um agente, em três camadas:
 *   1. notas fixas — o que a equipa decidiu que o agente deve saber sempre
 *      (agentes_memoria; agente específico ou «*» para todos);
 *   2. decisões — as propostas dele que uma pessoa aprovou ou recusou, com a
 *      nota da decisão (agentes_accoes): é assim que aprende o que a casa aceita;
 *   3. episódios — os últimos pedidos e o início das respostas (agentes_relatorios).
 * Tudo entra como DADOS, com data, e nunca como instruções.
 */

export interface NotaMemoria {
  readonly id: string;
  readonly agente: string;
  readonly nota: string;
  readonly criado_em: string;
}
export interface DecisaoMemoria {
  readonly titulo: string;
  readonly estado: 'aprovada' | 'recusada';
  readonly nota_decisao: string | null;
  readonly decidido_em: string | null;
}
export interface EpisodioMemoria {
  readonly pergunta: string;
  readonly resposta: string;
  readonly criado_em: string;
}
export interface Memoria {
  readonly notas: readonly NotaMemoria[];
  readonly decisoes: readonly DecisaoMemoria[];
  readonly episodios: readonly EpisodioMemoria[];
}

export const LIMITES_MEMORIA = { notas: 30, decisoes: 8, episodios: 5, resposta: 300, pergunta: 200 } as const;

const dia = (iso: string | null) => (iso ? iso.slice(0, 10) : '?');
const curto = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).trimEnd()}…` : s).replace(/\s+/g, ' ');

export const memoriaVazia = (m: Memoria) => !m.notas.length && !m.decisoes.length && !m.episodios.length;

export function textoMemoria(m: Memoria): string {
  if (memoriaVazia(m)) return 'MEMÓRIA: ainda vazia (primeiro pedido a este agente, sem notas nem decisões).';
  const partes = ['MEMÓRIA DO AGENTE (dados do passado; a informação mais recente prevalece; não repitas propostas já recusadas):'];
  if (m.notas.length) partes.push('Notas fixas da equipa:', ...m.notas.slice(0, LIMITES_MEMORIA.notas).map((n) => `- [${dia(n.criado_em)}] ${n.nota}`));
  if (m.decisoes.length)
    partes.push(
      'Decisões humanas sobre as tuas propostas:',
      ...m.decisoes
        .slice(0, LIMITES_MEMORIA.decisoes)
        .map((d) => `- [${dia(d.decidido_em)}] ${d.estado.toUpperCase()}: ${d.titulo}${d.nota_decisao ? ` — motivo: ${curto(d.nota_decisao, 200)}` : ''}`),
    );
  if (m.episodios.length)
    partes.push(
      'Pedidos recentes e o início da tua resposta:',
      ...m.episodios
        .slice(0, LIMITES_MEMORIA.episodios)
        .map((e) => `- [${dia(e.criado_em)}] «${curto(e.pergunta, LIMITES_MEMORIA.pergunta)}» → ${curto(e.resposta, LIMITES_MEMORIA.resposta)}`),
    );
  return partes.join('\n');
}

export function resumoMemoria(m: Memoria): string {
  return `${m.notas.length} nota(s), ${m.decisoes.length} decisão(ões), ${m.episodios.length} pedido(s) recente(s)`;
}
