import { z } from 'zod';

/**
 * CONT-01 — Ler contactos de um CSV (exportado do Excel, Google Sheets, Outlook
 * ou de outro CRM). Aceita `,` ou `;`, aspas, e cabeçalhos em português ou
 * inglês. Não grava nada: devolve as linhas válidas e os erros por linha.
 */

export const MAX_LINHAS = 1000;

export const contactoNovo = z.object({
  nome: z.string().trim().min(1, 'falta o nome').max(200, 'nome demasiado longo'),
  email: z.string().trim().toLowerCase().email('e-mail inválido').max(254),
  telefone: z
    .string()
    .trim()
    .max(40, 'telefone demasiado longo')
    .regex(/^[+\d\s().-]*$/, 'telefone inválido')
    .optional()
    .transform((v) => v || undefined),
  cargo: z
    .string()
    .trim()
    .max(120, 'cargo demasiado longo')
    .optional()
    .transform((v) => v || undefined),
  organizacao: z
    .string()
    .trim()
    .max(200, 'organização demasiado longa')
    .optional()
    .transform((v) => v || undefined),
});
export type ContactoNovo = z.infer<typeof contactoNovo>;

const ALIAS: Readonly<Record<string, keyof ContactoNovo>> = {
  nome: 'nome',
  name: 'nome',
  'nome completo': 'nome',
  'full name': 'nome',
  contacto: 'nome',
  email: 'email',
  'e-mail': 'email',
  correio: 'email',
  'email address': 'email',
  mail: 'email',
  telefone: 'telefone',
  phone: 'telefone',
  telemovel: 'telefone',
  telemóvel: 'telefone',
  celular: 'telefone',
  whatsapp: 'telefone',
  mobile: 'telefone',
  cargo: 'cargo',
  role: 'cargo',
  funcao: 'cargo',
  função: 'cargo',
  title: 'cargo',
  'job title': 'cargo',
  organizacao: 'organizacao',
  organização: 'organizacao',
  empresa: 'organizacao',
  company: 'organizacao',
};

export function partirLinha(linha: string, sep: string): string[] {
  const fora: string[] = [];
  let campo = '';
  let aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (aspas) {
      if (c === '"' && linha[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) {
      fora.push(campo);
      campo = '';
    } else campo += c;
  }
  fora.push(campo);
  return fora.map((x) => x.trim());
}

export interface Leitura {
  readonly validos: ContactoNovo[];
  readonly erros: { linha: number; motivo: string }[];
  readonly semCabecalho?: true;
}

export function lerCsvContactos(texto: string): Leitura {
  const linhas = texto
    .replace(/^﻿/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim());
  if (linhas.length === 0) return { validos: [], erros: [{ linha: 1, motivo: 'ficheiro vazio' }] };
  const sep = (linhas[0].match(/;/g)?.length ?? 0) > (linhas[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  const cab = partirLinha(linhas[0], sep).map((h) => ALIAS[h.toLowerCase()]);
  if (!cab.includes('nome') || !cab.includes('email')) {
    return { validos: [], erros: [{ linha: 1, motivo: 'o cabeçalho tem de ter as colunas nome e email' }], semCabecalho: true };
  }
  const validos: ContactoNovo[] = [];
  const erros: { linha: number; motivo: string }[] = [];
  const vistos = new Set<string>();
  linhas.slice(1, MAX_LINHAS + 1).forEach((l, i) => {
    const celulas = partirLinha(l, sep);
    const obj: Record<string, string> = {};
    cab.forEach((k, j) => {
      if (k && celulas[j] !== undefined) obj[k] = celulas[j];
    });
    const r = contactoNovo.safeParse(obj);
    if (!r.success) erros.push({ linha: i + 2, motivo: r.error.issues[0]?.message ?? 'linha inválida' });
    else if (vistos.has(r.data.email)) erros.push({ linha: i + 2, motivo: 'e-mail repetido no ficheiro' });
    else {
      vistos.add(r.data.email);
      validos.push(r.data);
    }
  });
  if (linhas.length - 1 > MAX_LINHAS) erros.push({ linha: MAX_LINHAS + 2, motivo: `só se importam ${MAX_LINHAS} linhas de cada vez` });
  return { validos, erros };
}
