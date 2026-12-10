/**
 * MATRIX-02 — Lógica da autoavaliação (Etapas 3 e 4 do Life Discovery Engine).
 *
 * Pura e sem React, para ser testada sem navegador. O estado vive no
 * `localStorage` do visitante: lê-se com `lerEstado`, que recusa tudo o que não
 * tenha a forma esperada (um valor adulterado nunca chega à interface).
 */

export const MAX_PRIORIDADES = 3;
export const CHAVE_ARMAZENAMENTO = 'matrix:autoavaliacao:v1';

export interface EstadoAvaliacao {
  /** Classificação 1–10 por id de dimensão. Ausente = ainda não classificada. */
  readonly notas: Readonly<Record<string, number>>;
  /** Até três ids, pela ordem em que foram escolhidos. */
  readonly prioridades: readonly string[];
}

export const ESTADO_VAZIO: EstadoAvaliacao = { notas: {}, prioridades: [] };

const notaValida = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 10;

/** Valida o que vem do armazenamento contra as dimensões conhecidas. */
export function lerEstado(bruto: string | null, ids: readonly string[]): EstadoAvaliacao {
  if (!bruto) return ESTADO_VAZIO;
  let dados: unknown;
  try {
    dados = JSON.parse(bruto);
  } catch {
    return ESTADO_VAZIO;
  }
  if (!dados || typeof dados !== 'object') return ESTADO_VAZIO;
  const conhecidos = new Set(ids);
  const { notas, prioridades } = dados as { notas?: unknown; prioridades?: unknown };
  const notasLimpas: Record<string, number> = {};
  if (notas && typeof notas === 'object') {
    for (const [id, v] of Object.entries(notas as Record<string, unknown>)) {
      if (conhecidos.has(id) && notaValida(v)) notasLimpas[id] = v;
    }
  }
  const prioridadesLimpas = Array.isArray(prioridades)
    ? prioridades
        .filter((p): p is string => typeof p === 'string' && conhecidos.has(p))
        .filter((p, i, todos) => todos.indexOf(p) === i)
        .slice(0, MAX_PRIORIDADES)
    : [];
  return { notas: notasLimpas, prioridades: prioridadesLimpas };
}

export function definirNota(estado: EstadoAvaliacao, id: string, nota: number): EstadoAvaliacao {
  if (!notaValida(nota)) return estado;
  return { ...estado, notas: { ...estado.notas, [id]: nota } };
}

/** Liga ou desliga uma prioridade. Com três já escolhidas, não acrescenta uma quarta. */
export function alternarPrioridade(estado: EstadoAvaliacao, id: string): EstadoAvaliacao {
  if (estado.prioridades.includes(id)) {
    return { ...estado, prioridades: estado.prioridades.filter((p) => p !== id) };
  }
  if (estado.prioridades.length >= MAX_PRIORIDADES) return estado;
  return { ...estado, prioridades: [...estado.prioridades, id] };
}

/** Média das dimensões classificadas, com uma casa decimal; `null` sem nenhuma. */
export function media(estado: EstadoAvaliacao): number | null {
  const valores = Object.values(estado.notas);
  if (valores.length === 0) return null;
  return Math.round((valores.reduce((a, v) => a + v, 0) / valores.length) * 10) / 10;
}

/** As `n` dimensões classificadas mais baixas; empates pela ordem dada em `ids`. */
export function maisBaixas(estado: EstadoAvaliacao, ids: readonly string[], n = 3): string[] {
  return ids
    .map((id, ordem) => ({ id, ordem, nota: estado.notas[id] }))
    .filter((x): x is { id: string; ordem: number; nota: number } => x.nota !== undefined)
    .sort((a, b) => a.nota - b.nota || a.ordem - b.ordem)
    .slice(0, n)
    .map((x) => x.id);
}

/** Resumo em texto simples, para o visitante copiar e guardar onde quiser. */
export function resumoTexto(
  estado: EstadoAvaliacao,
  dimensoes: readonly { id: string; nome: string; accao: string }[],
  rotulos: { cabecalho: string; media: string; prioridades: string; primeiraAccao: string },
): string {
  const linhas = [rotulos.cabecalho, ''];
  for (const d of dimensoes) {
    const nota = estado.notas[d.id];
    linhas.push(`${d.nome}: ${nota ?? '—'}/10`);
  }
  const m = media(estado);
  linhas.push('', `${rotulos.media}: ${m ?? '—'}`);
  if (estado.prioridades.length > 0) {
    linhas.push('', `${rotulos.prioridades}:`);
    estado.prioridades.forEach((id, i) => {
      const d = dimensoes.find((x) => x.id === id);
      if (d) linhas.push(`${i + 1}. ${d.nome} — ${rotulos.primeiraAccao}: ${d.accao}`);
    });
  }
  return linhas.join('\n');
}
