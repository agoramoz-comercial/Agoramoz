import { z } from 'zod';
import { FASES_OPORTUNIDADE, FASE_OPORTUNIDADE, type FaseOportunidade } from '@/lib/admin/labels';
import { MAX_LINHAS, partirLinha } from './contactos-importar';

/**
 * OPO-01 — Oportunidades novas, do formulário ou de um CSV. A fase aceita o
 * código («proposta») ou o rótulo («Proposta», «Descoberta»); «perdido» não
 * entra por aqui, porque pede motivo. Não grava nada.
 */

const MOEDAS = ['MZN', 'EUR', 'BRL', 'USD'] as const;

function fase(v: string | undefined): FaseOportunidade | undefined {
  if (!v) return undefined;
  const t = v
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
  return (
    FASES_OPORTUNIDADE.find((f) => f === t) ??
    FASES_OPORTUNIDADE.find(
      (f) =>
        FASE_OPORTUNIDADE[f].texto
          .toLowerCase()
          .normalize('NFD')
          .replace(/\p{Diacritic}/gu, '') === t,
    )
  );
}

const texto = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || undefined);
const data = z
  .string()
  .trim()
  .optional()
  .transform((v) => v || undefined)
  .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), 'data no formato AAAA-MM-DD');

export const oportunidadeNova = z
  .object({
    fase: z
      .string()
      .optional()
      .transform((v, ctx) => {
        const f = v?.trim() ? fase(v) : 'novo';
        if (!f) ctx.addIssue({ code: 'custom', message: 'fase desconhecida' });
        else if (f === 'perdido') ctx.addIssue({ code: 'custom', message: 'para «perdido» use a ficha (pede o motivo)' });
        return (f ?? 'novo') as FaseOportunidade;
      }),
    valor: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? Number(v.replace(/\s/g, '').replace(',', '.')) : undefined))
      .refine((v) => v === undefined || (Number.isFinite(v) && v >= 0), 'valor inválido'),
    moeda: z
      .string()
      .trim()
      .toUpperCase()
      .optional()
      .transform((v) => v || undefined)
      .refine((v) => !v || (MOEDAS as readonly string[]).includes(v), 'moeda: MZN, EUR, BRL ou USD'),
    fecho: data,
    proxima_accao: texto(200),
    proxima_data: data,
  })
  .transform((r) => ({ ...r, moeda: r.valor !== undefined ? (r.moeda ?? 'MZN') : undefined }))
  .refine((r) => !r.proxima_accao || r.proxima_data, { message: 'a próxima acção precisa de data' });
export type OportunidadeNova = z.infer<typeof oportunidadeNova>;

export interface LinhaOportunidade {
  readonly oportunidade: OportunidadeNova;
  readonly contacto: { nome?: string; email?: string };
  readonly organizacao?: string;
}

const ALIAS: Readonly<Record<string, string>> = {
  contacto: 'contacto',
  nome: 'contacto',
  'nome do contacto': 'contacto',
  email: 'email',
  'e-mail': 'email',
  organizacao: 'organizacao',
  organização: 'organizacao',
  empresa: 'organizacao',
  fase: 'fase',
  etapa: 'fase',
  valor: 'valor',
  moeda: 'moeda',
  'data prevista de fecho': 'fecho',
  fecho: 'fecho',
  'proxima accao': 'proxima_accao',
  'próxima acção': 'proxima_accao',
  'proxima acao': 'proxima_accao',
  'próxima ação': 'proxima_accao',
  'data da proxima accao': 'proxima_data',
  'data da próxima acção': 'proxima_data',
};

export function lerCsvOportunidades(conteudo: string): { validos: LinhaOportunidade[]; erros: { linha: number; motivo: string }[] } {
  const linhas = conteudo
    .replace(/^﻿/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim());
  if (linhas.length === 0) return { validos: [], erros: [{ linha: 1, motivo: 'ficheiro vazio' }] };
  const sep = (linhas[0].match(/;/g)?.length ?? 0) > (linhas[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  const cab = partirLinha(linhas[0], sep).map((h) => ALIAS[h.toLowerCase().replace(/\s+/g, ' ').trim()]);
  if (!cab.includes('contacto') && !cab.includes('email')) {
    return { validos: [], erros: [{ linha: 1, motivo: 'o cabeçalho tem de ter a coluna contacto ou email' }] };
  }
  const validos: LinhaOportunidade[] = [];
  const erros: { linha: number; motivo: string }[] = [];
  linhas.slice(1, MAX_LINHAS + 1).forEach((l, i) => {
    const c = partirLinha(l, sep).map((x) => x.replace(/^'(?=[=+\-@])/, ''));
    const o: Record<string, string> = {};
    cab.forEach((k, j) => {
      if (k && c[j]) o[k] = c[j];
    });
    const email = o.email?.toLowerCase();
    if (!o.contacto && !email) return erros.push({ linha: i + 2, motivo: 'falta o contacto (nome ou e-mail)' });
    if (email && !z.string().email().safeParse(email).success) return erros.push({ linha: i + 2, motivo: 'e-mail inválido' });
    const r = oportunidadeNova.safeParse(o);
    if (!r.success) return erros.push({ linha: i + 2, motivo: r.error.issues[0]?.message ?? 'linha inválida' });
    validos.push({ oportunidade: r.data, contacto: { nome: o.contacto?.slice(0, 200), email }, organizacao: o.organizacao?.slice(0, 200) });
  });
  if (linhas.length - 1 > MAX_LINHAS) erros.push({ linha: MAX_LINHAS + 2, motivo: `só se importam ${MAX_LINHAS} linhas de cada vez` });
  return { validos, erros };
}

export const MODELO_OPORTUNIDADES =
  'contacto;email;organizacao;fase;valor;moeda;data prevista de fecho;próxima acção;data da próxima acção\nAna Cossa;ana@empresa.co.mz;Empresa Exemplo;Qualificação;250000;MZN;2027-02-28;Reunião de diagnóstico;2026-12-15\n';
