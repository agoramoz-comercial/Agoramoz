import { z } from 'zod';
import { NOTAS } from './aprender';

/** MATRIX-41 — Validação das escritas da Fase 3. A base volta a validar (0039). */

const vazioNulo = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));
const diaOpcional = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))));
const idOpcional = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || z.guid().safeParse(v).success);

export const TIPOS_MATERIAL = ['livro', 'curso', 'artigo', 'video', 'documento', 'idioma', 'outro'] as const;
export const UNIDADES = ['capitulos', 'paginas', 'licoes', 'minutos'] as const;
export const ESTADOS_MATERIAL = ['por_comecar', 'a_estudar', 'pausado', 'concluido'] as const;

export const esquemaMaterial = z.object({
  titulo: z.string().trim().min(1).max(160),
  tipo: z.enum(TIPOS_MATERIAL),
  fonte: vazioNulo(160),
  url: vazioNulo(500).refine((v) => v === null || /^https:\/\/[^\s]+$/.test(v), 'só https'),
  unidade: z.enum(UNIDADES),
  total: z.coerce.number().int().min(1).max(100000),
  data_alvo: diaOpcional,
});

export const esquemaEstadoMaterial = z.object({ id: z.guid(), estado: z.enum(ESTADOS_MATERIAL) });

export const esquemaSessao = z
  .object({
    material_id: z.guid(),
    unidades: z.coerce.number().int().min(0).max(10000),
    minutos: z.coerce.number().int().min(0).max(1440),
    nota: vazioNulo(500),
  })
  .refine((s) => s.unidades > 0 || s.minutos > 0, 'sessão vazia');

export const esquemaCartao = z.object({
  frente: z.string().trim().min(1).max(500),
  verso: z.string().trim().min(1).max(1000),
  material_id: idOpcional,
});

export const esquemaRevisaoCartao = z.object({
  id: z.guid(),
  nota: z.coerce.number().pipe(z.union(NOTAS.map((n) => z.literal(n)) as [z.ZodLiteral<0>, z.ZodLiteral<3>, z.ZodLiteral<4>, z.ZodLiteral<5>])),
});
