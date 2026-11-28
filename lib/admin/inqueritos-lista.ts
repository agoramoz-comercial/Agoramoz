import { estadoDoInquerito, type EstadoInquerito } from './labels';

/**
 * INQ-LISTA-01 — A lista de inquéritos organizada por estado (derivado, como
 * antes: sem coluna nova) e pesquisa pelo nome. Contagens só do que foi lido.
 */
export interface LinhaInquerito {
  readonly id: string;
  readonly name: string;
  readonly active: boolean;
  readonly updated_at: string;
  readonly questionnaire_versions: readonly { version: number; published_at: string | null; retired_at: string | null }[];
}

export const ESTADOS_LISTA = ['todos', 'rascunho', 'aberto', 'fechado'] as const;
export type FiltroEstado = (typeof ESTADOS_LISTA)[number];

export function lerFiltro(v: string | undefined): FiltroEstado {
  return (ESTADOS_LISTA as readonly string[]).includes(v ?? '') ? (v as FiltroEstado) : 'todos';
}

export function organizar(linhas: readonly LinhaInquerito[], filtro: FiltroEstado, q: string) {
  const com = linhas.map((l) => ({ ...l, estado: estadoDoInquerito(l.active, l.questionnaire_versions) as EstadoInquerito }));
  const contagem: Record<FiltroEstado, number> = { todos: com.length, rascunho: 0, aberto: 0, fechado: 0 };
  for (const l of com) contagem[l.estado] += 1;
  const termo = q.trim().toLocaleLowerCase('pt-PT');
  const filtradas = com.filter((l) => (filtro === 'todos' || l.estado === filtro) && (!termo || l.name.toLocaleLowerCase('pt-PT').includes(termo)));
  return { contagem, filtradas };
}

export const PASSOS = ['resumo', 'perguntas', 'partilha', 'resultados'] as const;
export type Passo = (typeof PASSOS)[number];
export function lerPasso(v: string | undefined, ok?: string): Passo {
  if ((PASSOS as readonly string[]).includes(v ?? '') && v !== 'resultados') return v as Passo;
  return ok === 'link' || ok === 'revogado' ? 'partilha' : 'perguntas';
}
