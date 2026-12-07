import { z } from 'zod';
import { deMaputo } from '@/lib/agendamento/manual';

/**
 * LNK-01 — Regras das publicações LinkedIn. Os agentes só escrevem rascunhos;
 * publica-se apenas o que uma pessoa aprovou: o dono, no perfil pessoal; o
 * admin, na página da empresa.
 */

export const PERFIS = ['pessoal', 'empresa'] as const;
export type Perfil = (typeof PERFIS)[number];
export const ESTADOS_POST = ['rascunho', 'aprovado', 'publicado', 'falhou', 'recusado'] as const;
export type EstadoPost = (typeof ESTADOS_POST)[number];
export const ROTULO_PERFIL: Record<Perfil, string> = { pessoal: 'O meu perfil', empresa: 'Página da empresa' };
export const ROTULO_ESTADO_POST: Record<EstadoPost, string> = {
  rascunho: 'Rascunho',
  aprovado: 'Aprovado (na fila)',
  publicado: 'Publicado',
  falhou: 'Falhou',
  recusado: 'Recusado',
};
export const LIMITE_TEXTO = 3000;

export const postNovo = z.object({
  perfil: z.enum(PERFIS),
  texto: z.string().trim().min(1, 'Escreva o texto.').max(LIMITE_TEXTO, `Máximo de ${LIMITE_TEXTO} caracteres.`),
  agendado: z
    .string()
    .trim()
    .refine((v) => !v || deMaputo(v) !== null, 'Data inválida.')
    .transform((v) => (v ? deMaputo(v) : null)),
  fonte: z
    .string()
    .trim()
    .max(300)
    .transform((v) => v || null),
});

export interface PostDono {
  perfil: Perfil;
  autor_id: string;
  estado: EstadoPost;
}

/** Quem edita: o autor, enquanto não estiver publicado; o admin edita os da empresa. */
export function podeEditar(p: PostDono, userId: string, papel: string): boolean {
  if (p.estado === 'publicado') return false;
  if (p.perfil === 'pessoal') return p.autor_id === userId;
  return p.autor_id === userId || papel === 'admin';
}

/** Quem aprova: no perfil pessoal, só o dono; na página da empresa, só o admin. */
export function podeAprovar(p: PostDono, userId: string, papel: string): boolean {
  if (p.estado !== 'rascunho' && p.estado !== 'falhou' && p.estado !== 'recusado') return false;
  return p.perfil === 'pessoal' ? p.autor_id === userId : papel === 'admin';
}

/** Um post entra na fila do n8n quando está aprovado e a hora já passou (ou não tem hora). */
export function prontoParaPublicar(p: { estado: string; agendado_para: string | null }, agora = new Date()): boolean {
  return p.estado === 'aprovado' && (!p.agendado_para || new Date(p.agendado_para) <= agora);
}
