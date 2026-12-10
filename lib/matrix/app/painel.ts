import { somarDias, ultimosSeteDias } from './validacao';

/**
 * MATRIX-18 — O painel calculado a partir das linhas da base. Puro: recebe o
 * que a pessoa tem e o dia de hoje no fuso dela, devolve o que se mostra.
 *
 * O progresso de um objetivo é contado, não estimado: «3 de 5 tarefas
 * concluídas». Não há percentagem inventada (regra da especificação).
 */

export interface Objetivo {
  id: string;
  titulo: string;
  categoria: string;
  criterio: string | null;
  prioridade: number;
  data_alvo: string | null;
  estado: string;
  criado_em: string;
}
export interface Tarefa {
  id: string;
  objetivo_id: string | null;
  titulo: string;
  data: string | null;
  feita_em: string | null;
  criado_em: string;
}
export interface Habito {
  id: string;
  objetivo_id: string | null;
  nome: string;
  motivo: string | null;
  gatilho: string | null;
  vezes_semana: number;
  activo: boolean;
}
export interface Registo {
  habito_id: string;
  dia: string;
}

export interface Painel {
  hoje: string;
  dias: string[];
  missao: (Tarefa & { atrasada: boolean })[];
  proximas: Tarefa[];
  feitasHoje: Tarefa[];
  objetivos: (Objetivo & { total: number; feitas: number })[];
  habitos: (Habito & { dias: Record<string, boolean>; naSemana: number; hojeFeito: boolean })[];
  numeros: { objetivosActivos: number; tarefasSemana: number; habitosHoje: number; habitosTotal: number };
}

/** O dia (AAAA-MM-DD) de um instante ISO, no fuso dado. */
export type DiaDe = (iso: string) => string;

const ABERTOS = new Set(['DRAFT', 'ACTIVE', 'PAUSED', 'BLOCKED', 'UNDER_REVIEW']);

export function montarPainel(
  dados: { objetivos: Objetivo[]; tarefas: Tarefa[]; habitos: Habito[]; registos: Registo[] },
  hoje: string,
  diaDe: DiaDe,
): Painel {
  const dias = ultimosSeteDias(hoje);
  const inicioSemana = somarDias(hoje, -6);

  const pendentes = dados.tarefas.filter((t) => !t.feita_em);
  const missao = pendentes
    .filter((t) => t.data === null || t.data <= hoje)
    .map((t) => ({ ...t, atrasada: t.data !== null && t.data < hoje }))
    // Atrasadas primeiro, depois as de hoje, depois as sem data; dentro, pela ordem de criação.
    .sort((a, b) => rank(a, hoje) - rank(b, hoje) || a.criado_em.localeCompare(b.criado_em));
  const proximas = pendentes.filter((t) => t.data !== null && t.data > hoje).sort((a, b) => a.data!.localeCompare(b.data!));
  const feitas = dados.tarefas.filter((t) => t.feita_em);
  const feitasHoje = feitas.filter((t) => diaDe(t.feita_em!) === hoje);
  const tarefasSemana = feitas.filter((t) => diaDe(t.feita_em!) >= inicioSemana).length;

  const objetivos = dados.objetivos
    .map((o) => {
      const ligadas = dados.tarefas.filter((t) => t.objetivo_id === o.id);
      return { ...o, total: ligadas.length, feitas: ligadas.filter((t) => t.feita_em).length };
    })
    .sort(
      (a, b) =>
        Number(!ABERTOS.has(a.estado)) - Number(!ABERTOS.has(b.estado)) ||
        a.prioridade - b.prioridade ||
        b.criado_em.localeCompare(a.criado_em),
    );

  const porHabito = new Map<string, Set<string>>();
  for (const r of dados.registos) {
    if (!porHabito.has(r.habito_id)) porHabito.set(r.habito_id, new Set());
    porHabito.get(r.habito_id)!.add(r.dia);
  }
  const habitos = dados.habitos
    .filter((h) => h.activo)
    .map((h) => {
      const feitos = porHabito.get(h.id) ?? new Set<string>();
      const marca = Object.fromEntries(dias.map((d) => [d, feitos.has(d)]));
      return { ...h, dias: marca, naSemana: dias.filter((d) => feitos.has(d)).length, hojeFeito: feitos.has(hoje) };
    });

  return {
    hoje,
    dias,
    missao,
    proximas,
    feitasHoje,
    objetivos,
    habitos,
    numeros: {
      objetivosActivos: dados.objetivos.filter((o) => o.estado === 'ACTIVE').length,
      tarefasSemana,
      habitosHoje: habitos.filter((h) => h.hojeFeito).length,
      habitosTotal: habitos.length,
    },
  };
}

function rank(t: Tarefa, hoje: string): number {
  if (t.data === null) return 2;
  return t.data < hoje ? 0 : 1;
}

/** Os próximos 7 dias (a começar amanhã) com as tarefas pendentes de cada um. */
export function montarAgenda(tarefas: Tarefa[], hoje: string): { dias: { dia: string; tarefas: Tarefa[] }[]; depois: number } {
  const pendentes = tarefas.filter((t) => !t.feita_em && t.data !== null && t.data > hoje);
  const fim = somarDias(hoje, 7);
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(hoje, i + 1)).map((dia) => ({
    dia,
    tarefas: pendentes.filter((t) => t.data === dia).sort((a, b) => a.criado_em.localeCompare(b.criado_em)),
  }));
  return { dias, depois: pendentes.filter((t) => t.data! > fim).length };
}

/**
 * Os números da semana (segunda a domingo) para a revisão: tarefas concluídas,
 * dias de hábito cumpridos e a meta somada dos hábitos activos. Só contagens.
 */
export function resumoSemana(
  dados: { tarefas: Pick<Tarefa, 'feita_em'>[]; habitos: Pick<Habito, 'vezes_semana' | 'activo'>[]; registos: Pick<Registo, 'dia'>[] },
  segunda: string,
  diaDe: DiaDe,
): { tarefas_feitas: number; habitos_feitos: number; habitos_meta: number } {
  const domingo = somarDias(segunda, 6);
  const naSemana = (d: string) => d >= segunda && d <= domingo;
  return {
    tarefas_feitas: dados.tarefas.filter((t) => t.feita_em && naSemana(diaDe(t.feita_em))).length,
    habitos_feitos: dados.registos.filter((r) => naSemana(r.dia)).length,
    habitos_meta: dados.habitos.filter((h) => h.activo).reduce((s, h) => s + h.vezes_semana, 0),
  };
}
