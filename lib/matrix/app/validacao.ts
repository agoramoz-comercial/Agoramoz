import { z } from 'zod';
import { IDS_CATEGORIAS, IDS_ESTADOS, PAISES } from './textos';

/**
 * MATRIX-12 — Validação de tudo o que entra pelas Server Actions do Made In
 * Mindset. A base volta a validar (checks da 0034); isto dá mensagens certas e
 * recusa cedo. Puro, sem Next nem Supabase, para ser testado.
 */

const texto = (min: number, max: number) => z.string().trim().min(min).max(max);
const opcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);
const dataISO = z
  .string()
  .trim()
  .transform((v) => (v === '' ? null : v))
  .nullable()
  .optional()
  .transform((v) => v ?? null)
  .refine((v) => v === null || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))), 'data inválida');
const uuidOpcional = z
  .string()
  .trim()
  .transform((v) => (v === '' ? null : v))
  .nullable()
  .optional()
  .transform((v) => v ?? null)
  .refine((v) => v === null || z.guid().safeParse(v).success, 'id inválido');

export const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const palavraPasse = z.string().min(10).max(128);

export const esquemaCriarConta = z.object({
  nome: texto(1, 80),
  email,
  password: palavraPasse,
  pais: z.enum(PAISES.map((p) => p.codigo) as [string, ...string[]]),
  idioma: z.enum(['pt', 'en']),
  // Fuso do navegador, para «hoje» ser o dia da pessoa. Inválido cai para Maputo.
  fuso: z
    .string()
    .max(64)
    .optional()
    .transform((v) => (v && fusoValido(v) ? v : 'Africa/Maputo')),
  termos: z.literal('on'),
});

export const esquemaEntrar = z.object({ email, password: z.string().min(1).max(128) });
export const esquemaEmail = z.object({ email });
export const esquemaNovaPalavraPasse = z.object({ token_hash: texto(10, 200), password: palavraPasse });
export const esquemaToken = z.object({ token_hash: texto(10, 200) });

export const esquemaObjetivo = z.object({
  titulo: texto(1, 140),
  categoria: z.enum(IDS_CATEGORIAS),
  criterio: opcional(300),
  prioridade: z.coerce.number().int().min(1).max(3),
  data_alvo: dataISO,
});
export const esquemaEstadoObjetivo = z.object({ id: z.guid(), estado: z.enum(IDS_ESTADOS) });

export const esquemaTarefa = z.object({
  titulo: texto(1, 200),
  data: dataISO,
  objetivo_id: uuidOpcional,
});

export const esquemaHabito = z.object({
  nome: texto(1, 120),
  vezes_semana: z.coerce.number().int().min(1).max(7),
  gatilho: opcional(200),
  motivo: opcional(300),
  objetivo_id: uuidOpcional,
});

export const esquemaId = z.object({ id: z.guid() });
export const esquemaRegisto = z.object({ habito_id: z.guid(), dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

/** Lê um FormData para um objecto simples (só os campos de texto). */
export function campos(fd: FormData): Record<string, string> {
  const saida: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === 'string') saida[k] = v;
  return saida;
}

export function fusoValido(fuso: string): boolean {
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: fuso });
    return true;
  } catch {
    return false;
  }
}

/** A data (AAAA-MM-DD) de um instante no fuso da pessoa. */
export function diaNoFuso(instante: Date, fuso: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: fusoValido(fuso) ? fuso : 'Africa/Maputo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instante);
}

/** Soma dias a uma data AAAA-MM-DD (sem fusos: aritmética de calendário). */
export function somarDias(dia: string, n: number): string {
  const d = new Date(`${dia}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Os últimos 7 dias, do mais antigo para hoje. */
export function ultimosSeteDias(hoje: string): string[] {
  return Array.from({ length: 7 }, (_, i) => somarDias(hoje, i - 6));
}

/** Um registo de hábito só se aceita para hoje ou os 6 dias anteriores. */
export function diaPermitido(dia: string, hoje: string): boolean {
  return ultimosSeteDias(hoje).includes(dia);
}
