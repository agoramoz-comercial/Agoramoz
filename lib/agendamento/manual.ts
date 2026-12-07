import { z } from 'zod';

/**
 * AGD-01 — Reuniões manuais. O formulário envia a hora de Maputo
 * («AAAA-MM-DDTHH:MM», sem fuso); aqui passa a instante (UTC+2, sem hora de
 * Verão) e volta ao formato do campo para editar.
 */

export const ESTADOS_AGENDA = ['marcada', 'realizada', 'cancelada'] as const;
export type EstadoAgenda = (typeof ESTADOS_AGENDA)[number];
export const ROTULO_ESTADO: Record<EstadoAgenda, string> = { marcada: 'Marcada', realizada: 'Realizada', cancelada: 'Cancelada' };

const LOCAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export function deMaputo(local: string): string | null {
  if (!LOCAL.test(local)) return null;
  const d = new Date(`${local}:00+02:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function paraMaputo(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(new Date(iso).getTime() + 2 * 3600_000);
  return d.toISOString().slice(0, 16);
}

const uuidOpc = z
  .string()
  .trim()
  .optional()
  .transform((v) => v || undefined)
  .refine((v) => !v || /^[0-9a-f-]{36}$/i.test(v), 'ligação inválida');

export const reuniaoNova = z
  .object({
    titulo: z.string().trim().min(1, 'falta o título').max(200, 'título demasiado longo'),
    inicio: z.string().transform((v, ctx) => {
      const r = deMaputo(v.trim());
      if (!r) ctx.addIssue({ code: 'custom', message: 'data e hora de início inválidas' });
      return r ?? '';
    }),
    fim: z
      .string()
      .optional()
      .transform((v, ctx) => {
        if (!v?.trim()) return undefined;
        const r = deMaputo(v.trim());
        if (!r) ctx.addIssue({ code: 'custom', message: 'data e hora de fim inválidas' });
        return r ?? undefined;
      }),
    local: z
      .string()
      .trim()
      .max(500, 'local demasiado longo')
      .optional()
      .transform((v) => v || undefined),
    notas: z
      .string()
      .trim()
      .max(2000, 'notas demasiado longas')
      .optional()
      .transform((v) => v || undefined),
    estado: z
      .string()
      .optional()
      .transform((v) => (v && (ESTADOS_AGENDA as readonly string[]).includes(v) ? (v as EstadoAgenda) : 'marcada')),
    contacto: uuidOpc,
    organizacao: uuidOpc,
    oportunidade: uuidOpc,
  })
  .refine((r) => !r.fim || r.fim >= r.inicio, { message: 'o fim tem de ser depois do início' });
export type ReuniaoNova = z.infer<typeof reuniaoNova>;
