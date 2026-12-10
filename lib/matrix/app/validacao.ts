import { z } from 'zod';
import { IDS_CATEGORIAS, IDS_ESTADOS, PAISES } from './textos';

/**
 * MATRIX-12 — Validação de tudo o que entra pelas Server Actions do Made In
 * Mindset. A base volta a validar (checks da 0035); isto dá mensagens certas e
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

/** MATRIX-65 — Perfil editável: nome, idioma e fuso (um fuso inválido é recusado, não trocado). */
export const esquemaPerfil = z.object({
  nome: texto(1, 80),
  idioma: z.enum(['pt', 'en']),
  fuso: z.string().max(64).refine((v) => fusoValido(v)),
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

/** As 10 dimensões que a 0036 aceita (mesma lista de content/matrix.ts). */
export const IDS_DIMENSOES = [
  'financas', 'intelecto', 'carreira', 'educacao', 'relacoes',
  'espiritualidade', 'disciplina', 'tempo', 'saude', 'satisfacao',
] as const;

/**
 * Lê a autoavaliação de um formulário: `nota_<dimensão>` (1–10 ou vazio) e
 * `prioridade` repetido (até 3, cada uma tem de ter nota). Devolve `null` se
 * algo não bater certo ou se não houver nenhuma nota.
 */
export function lerAvaliacao(fd: FormData): { notas: Record<string, number>; prioridades: string[] } | null {
  const notas: Record<string, number> = {};
  for (const id of IDS_DIMENSOES) {
    const bruto = fd.get(`nota_${id}`);
    if (bruto === null || bruto === '') continue;
    if (typeof bruto !== 'string' || !/^(10|[1-9])$/.test(bruto)) return null;
    notas[id] = Number(bruto);
  }
  if (Object.keys(notas).length === 0) return null;
  const prioridades = fd.getAll('prioridade');
  if (prioridades.length > 3) return null;
  const vistas = new Set<string>();
  for (const p of prioridades) {
    if (typeof p !== 'string' || !(p in notas) || vistas.has(p)) return null;
    vistas.add(p);
  }
  return { notas, prioridades: [...vistas] };
}

export const esquemaRevisao = z.object({
  correu_bem: opcional(1000),
  travou: opcional(1000),
  aprendi: opcional(1000),
  foco: opcional(300),
});

/** A segunda-feira da semana de um dia AAAA-MM-DD. */
export function inicioSemana(dia: string): string {
  const semana = new Date(`${dia}T00:00:00Z`).getUTCDay(); // 0 = domingo
  return somarDias(dia, -((semana + 6) % 7));
}
