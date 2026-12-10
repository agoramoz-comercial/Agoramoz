import { z } from 'zod';

/** MATRIX-50 — Validação da Fase 4. A base volta a validar (0040). */

export const TRADICOES = ['crista', 'islamica', 'judaica', 'hindu', 'budista', 'tradicional', 'outra', 'nenhuma', 'reservado'] as const;
export const TIPOS_DIARIO = ['oracao', 'leitura', 'meditacao', 'gratidao', 'reflexao'] as const;

/** «06:00, 21:30» → ['06:00', '21:30'], ordenados e sem repetidos; `null` se algum for inválido. */
export function lerHorarios(bruto: string): string[] | null {
  const partes = bruto
    .split(/[,;\s]+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => (/^\d:\d{2}$/.test(p) ? `0${p}` : p));
  if (partes.length > 8 || partes.some((p) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(p))) return null;
  return [...new Set(partes)].sort();
}

export const esquemaEspiritual = z.object({
  tradicao: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || (TRADICOES as readonly string[]).includes(v)),
  horarios: z.string().max(200).transform((v, ctx) => {
    const h = lerHorarios(v);
    if (!h) {
      ctx.addIssue({ code: 'custom', message: 'horário inválido' });
      return z.NEVER;
    }
    return h;
  }),
  plano_leitura: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => (v ? v : null)),
});

export const esquemaDiario = z.object({
  tipo: z.enum(TIPOS_DIARIO),
  texto: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((v) => (v ? v : null)),
});

export const esquemaCodigo = z.object({ codigo: z.string().trim().toUpperCase().regex(/^[0-9A-F]{12}$/) });
export const esquemaPartilha = z.object({ id: z.guid(), partilhado: z.enum(['0', '1']) });
