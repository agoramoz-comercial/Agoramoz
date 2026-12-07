import { z } from 'zod';
import { MAX_LINHAS, partirLinha } from './contactos-importar';

/**
 * ORG-01 — Organizações e pessoas com papel na compra: validação comum ao
 * formulário e ao CSV. Só dados reais: cada registo pode levar a fonte (de
 * onde veio) e a data em que foi visto. Não grava nada.
 */

const opcional = (max: number, msg: string) =>
  z
    .string()
    .trim()
    .max(max, msg)
    .optional()
    .transform((v) => v || undefined);

const telefone = z
  .string()
  .trim()
  .max(60, 'telefone demasiado longo')
  .regex(/^[+\d\s().\/-]*$/, 'telefone inválido')
  .optional()
  .transform((v) => v || undefined);

const url = z
  .string()
  .trim()
  .max(300, 'endereço demasiado longo')
  .optional()
  .transform((v) => (v ? (/^https?:\/\//i.test(v) ? v : `https://${v}`) : undefined))
  .refine((v) => !v || /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(v), 'endereço web inválido');

const emailOpc = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .optional()
  .transform((v) => v || undefined)
  .refine((v) => !v || z.string().email().safeParse(v).success, 'e-mail inválido');

const dataOpc = z
  .string()
  .trim()
  .optional()
  .transform((v) => v || undefined)
  .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), 'data no formato AAAA-MM-DD');

export const organizacaoNova = z.object({
  nome: z.string().trim().min(1, 'falta o nome').max(200, 'nome demasiado longo'),
  website: url,
  telefone,
  email: emailOpc,
  colaboradores: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number(v.replace(/[\s.]/g, '')) : undefined))
    .refine((v) => v === undefined || (Number.isInteger(v) && v >= 1 && v <= 1_000_000), 'nº de colaboradores inválido'),
  setor: opcional(80, 'setor demasiado longo'),
  endereco: opcional(300, 'morada demasiado longa'),
  cidade: opcional(80, 'cidade demasiado longa'),
  pais: z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .transform((v) => v || 'mz')
    .refine((v) => /^[a-z]{2}$/.test(v), 'país em 2 letras (mz, pt…)'),
  linkedin: url,
  facebook: url,
  instagram: url,
  fonte: opcional(300, 'fonte demasiado longa'),
  fonte_data: dataOpc,
  notas: opcional(2000, 'notas demasiado longas'),
});
export type OrganizacaoNova = z.infer<typeof organizacaoNova>;

export const PAPEIS = ['decisor', 'influenciador', 'utilizador', 'outro'] as const;
export type Papel = (typeof PAPEIS)[number];
export const ROTULO_PAPEL: Record<Papel, string> = {
  decisor: 'Decisor',
  influenciador: 'Influenciador',
  utilizador: 'Utilizador',
  outro: 'Outro',
};

export const pessoaNova = z.object({
  nome: z.string().trim().min(1, 'falta o nome').max(200, 'nome demasiado longo'),
  cargo: opcional(120, 'cargo demasiado longo'),
  papel: z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .transform((v) => v || undefined)
    .refine((v) => !v || (PAPEIS as readonly string[]).includes(v), 'papel: decisor, influenciador, utilizador ou outro')
    .transform((v) => v as Papel | undefined),
  email: emailOpc,
  telefone,
  linkedin: url,
  fonte: opcional(300, 'fonte demasiado longa'),
  fonte_data: dataOpc,
});
export type PessoaNova = z.infer<typeof pessoaNova>;

/** O domínio do website, sem «www.», para ligar contactos por e-mail. */
export function dominioDe(website: string | undefined): string | undefined {
  if (!website) return undefined;
  try {
    return new URL(website).hostname.toLowerCase().replace(/^www\./, '') || undefined;
  } catch {
    return undefined;
  }
}

export function redesDe(o: Pick<OrganizacaoNova, 'linkedin' | 'facebook' | 'instagram'>): Record<string, string> {
  const r: Record<string, string> = {};
  if (o.linkedin) r.linkedin = o.linkedin;
  if (o.facebook) r.facebook = o.facebook;
  if (o.instagram) r.instagram = o.instagram;
  return r;
}

const ALIAS: Readonly<Record<string, keyof OrganizacaoNova>> = {
  nome: 'nome',
  empresa: 'nome',
  organizacao: 'nome',
  organização: 'nome',
  name: 'nome',
  company: 'nome',
  website: 'website',
  site: 'website',
  web: 'website',
  telefone: 'telefone',
  phone: 'telefone',
  contacto: 'telefone',
  email: 'email',
  'e-mail': 'email',
  colaboradores: 'colaboradores',
  funcionarios: 'colaboradores',
  funcionários: 'colaboradores',
  employees: 'colaboradores',
  setor: 'setor',
  sector: 'setor',
  industry: 'setor',
  morada: 'endereco',
  endereco: 'endereco',
  endereço: 'endereco',
  address: 'endereco',
  cidade: 'cidade',
  city: 'cidade',
  pais: 'pais',
  país: 'pais',
  country: 'pais',
  linkedin: 'linkedin',
  facebook: 'facebook',
  instagram: 'instagram',
  fonte: 'fonte',
  source: 'fonte',
  'data da fonte': 'fonte_data',
  fonte_data: 'fonte_data',
  notas: 'notas',
  notes: 'notas',
};

/** Colunas opcionais de uma pessoa na mesma linha (decisor e influenciador). */
const PESSOA: Readonly<Record<string, [Papel, keyof PessoaNova]>> = {
  decisor: ['decisor', 'nome'],
  'cargo decisor': ['decisor', 'cargo'],
  'email decisor': ['decisor', 'email'],
  'telefone decisor': ['decisor', 'telefone'],
  'linkedin decisor': ['decisor', 'linkedin'],
  influenciador: ['influenciador', 'nome'],
  'cargo influenciador': ['influenciador', 'cargo'],
  'email influenciador': ['influenciador', 'email'],
  'telefone influenciador': ['influenciador', 'telefone'],
  'linkedin influenciador': ['influenciador', 'linkedin'],
};

export interface LinhaOrganizacao {
  readonly organizacao: OrganizacaoNova;
  readonly pessoas: PessoaNova[];
}

export interface LeituraOrganizacoes {
  readonly validos: LinhaOrganizacao[];
  readonly erros: { linha: number; motivo: string }[];
}

export function lerCsvOrganizacoes(texto: string): LeituraOrganizacoes {
  const linhas = texto
    .replace(/^﻿/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim());
  if (linhas.length === 0) return { validos: [], erros: [{ linha: 1, motivo: 'ficheiro vazio' }] };
  const sep = (linhas[0].match(/;/g)?.length ?? 0) > (linhas[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  const brutos = partirLinha(linhas[0], sep).map((h) => h.toLowerCase().replace(/\s+/g, ' ').trim());
  const cab = brutos.map((h) => ALIAS[h]);
  if (!cab.includes('nome')) return { validos: [], erros: [{ linha: 1, motivo: 'o cabeçalho tem de ter a coluna nome (ou empresa)' }] };

  const validos: LinhaOrganizacao[] = [];
  const erros: { linha: number; motivo: string }[] = [];
  const vistos = new Set<string>();
  linhas.slice(1, MAX_LINHAS + 1).forEach((l, i) => {
    // A exportação protege fórmulas com «'» (ex.: «'+258…»); ao voltar a entrar, tira-se.
    const celulas = partirLinha(l, sep).map((c) => c.replace(/^'(?=[=+\-@])/, ''));
    const org: Record<string, string> = {};
    const pes: Partial<Record<Papel, Record<string, string>>> = {};
    brutos.forEach((h, j) => {
      const v = celulas[j];
      if (v === undefined || v === '') return;
      const k = cab[j];
      if (k) org[k] = v;
      const p = PESSOA[h];
      if (p) (pes[p[0]] ??= {})[p[1]] = v;
    });
    const r = organizacaoNova.safeParse(org);
    if (!r.success) {
      erros.push({ linha: i + 2, motivo: r.error.issues[0]?.message ?? 'linha inválida' });
      return;
    }
    const chave = r.data.nome.toLowerCase();
    if (vistos.has(chave)) {
      erros.push({ linha: i + 2, motivo: 'organização repetida no ficheiro' });
      return;
    }
    const pessoas: PessoaNova[] = [];
    for (const [papel, dados] of Object.entries(pes)) {
      if (!dados.nome) continue;
      const rp = pessoaNova.safeParse({ ...dados, papel, fonte: r.data.fonte, fonte_data: r.data.fonte_data });
      if (rp.success) pessoas.push(rp.data);
      else erros.push({ linha: i + 2, motivo: `${papel}: ${rp.error.issues[0]?.message ?? 'inválido'}` });
    }
    vistos.add(chave);
    validos.push({ organizacao: r.data, pessoas });
  });
  if (linhas.length - 1 > MAX_LINHAS) erros.push({ linha: MAX_LINHAS + 2, motivo: `só se importam ${MAX_LINHAS} linhas de cada vez` });
  return { validos, erros };
}

export const CABECALHO_MODELO =
  'nome;website;telefone;email;colaboradores;setor;morada;cidade;pais;linkedin;facebook;instagram;decisor;cargo decisor;email decisor;telefone decisor;linkedin decisor;influenciador;cargo influenciador;email influenciador;telefone influenciador;linkedin influenciador;fonte;data da fonte;notas';
