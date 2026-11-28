import { TODOS_AGENTES, sistemaDe, type Sistema } from './agentes';

/** As áreas do painel onde se pode pedir a um agente (AG-AREA-01). */
export const AREAS = ['central', 'diagnosticos', 'news', 'cursos', 'inqueritos'] as const;
export type Area = (typeof AREAS)[number];

export const ROTA_DA_AREA: Readonly<Record<Area, string>> = {
  central: '/admin/agentes',
  diagnosticos: '/admin/diagnosticos',
  news: '/admin/news',
  cursos: '/admin/cursos',
  inqueritos: '/admin/inqueritos',
};



/** O que o cliente precisa de cada agente (sem contratos nem proibições). */
export interface AgenteResumo {
  readonly id: string;
  readonly papel: string;
  readonly objectivo: string;
  readonly sistema: Sistema;
}

export function agentesResumo(): AgenteResumo[] {
  return TODOS_AGENTES.map((a) => ({ id: a.id, papel: a.papel, objectivo: a.objectivo, sistema: sistemaDe(a) }));
}

/** Agentes sugeridos por área: os que o documento põe mais perto do trabalho. */
export const SUGERIDOS: Readonly<Record<Area, readonly string[]>> = {
  central: ['AG-01'],
  diagnosticos: ['AG-03', 'AG-07', 'AG-22'],
  news: ['AG-04', 'AG-05', 'AG-22'],
  cursos: ['WX04', 'AG-24', 'WX10'],
  inqueritos: ['AG-06', 'WX10', 'AG-23'],
};

const PESSOAL = /e-?mail|phone|telefone|telem[oó]vel|whatsapp|\bnome\b|\bname\b|contact|contacto|morada|address|nuit|\bbi\b|password|token/i;

/**
 * AG-AREA-02 — Contexto para um agente a partir de dados do ecrã, sem dados
 * pessoais (o motor é externo): tiram-se as chaves que parecem nome, e-mail,
 * telefone, morada ou credenciais, e corta-se a 8 000 caracteres.
 */
export function contextoSemPessoais(titulo: string, dados: unknown): string {
  const limpo = (v: unknown, prof = 0): unknown => {
    if (prof > 6) return '…';
    if (Array.isArray(v)) return v.slice(0, 60).map((x) => limpo(x, prof + 1));
    if (v && typeof v === 'object')
      return Object.fromEntries(
        Object.entries(v as Record<string, unknown>)
          .filter(([k]) => !PESSOAL.test(k))
          .map(([k, x]) => [k, limpo(x, prof + 1)]),
      );
    if (typeof v === 'string') return /\S+@\S+\.\S+/.test(v) ? '[e-mail retirado]' : v.slice(0, 1500);
    return v;
  };
  return `${titulo}\n${JSON.stringify(limpo(dados), null, 1)}`.slice(0, 8000);
}
