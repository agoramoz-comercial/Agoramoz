import { z } from 'zod';
import { CATEGORIAS_DESPESA, CATEGORIAS_MOV, MOEDAS, TIPOS_CONTA, lerValor } from './riqueza';

/** MATRIX-31 — Validação das escritas da Fase 2. A base volta a validar (0038). */

const valor = z.string().transform((v, ctx) => {
  const c = lerValor(v);
  if (c === null) {
    ctx.addIssue({ code: 'custom', message: 'valor inválido' });
    return z.NEVER;
  }
  return c;
});
const valorOuZero = z.string().transform((v, ctx) => {
  if (v.trim() === '' || v.trim() === '0') return 0;
  const c = lerValor(v);
  if (c === null) {
    ctx.addIssue({ code: 'custom', message: 'valor inválido' });
    return z.NEVER;
  }
  return c;
});
const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)));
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
const moeda = z.enum(MOEDAS);

export const esquemaContaFin = z
  .object({
    nome: z.string().trim().min(1).max(80),
    tipo: z.enum(TIPOS_CONTA),
    moeda,
    saldo: valorOuZero,
  })
  .transform((c) => ({
    nome: c.nome,
    tipo: c.tipo,
    natureza: c.tipo === 'divida' ? ('passivo' as const) : ('ativo' as const),
    moeda: c.moeda,
    saldo_inicial_cent: c.saldo,
  }));

export const esquemaSaldoPassivo = z.object({ id: z.guid(), saldo: valorOuZero });

export const esquemaMovimento = z
  .object({
    conta_id: z.guid(),
    data: dia,
    tipo: z.enum(['receita', 'despesa']),
    valor,
    categoria: z.enum(CATEGORIAS_MOV),
    descricao: z
      .string()
      .trim()
      .max(200)
      .optional()
      .transform((v) => (v ? v : null)),
  })
  .transform((m) => ({ conta_id: m.conta_id, data: m.data, tipo: m.tipo, valor_cent: m.valor, categoria: m.categoria, descricao: m.descricao }));

export const esquemaOrcamento = z
  .object({ categoria: z.enum(CATEGORIAS_DESPESA), moeda, limite: valor })
  .transform((o) => ({ categoria: o.categoria, moeda: o.moeda, limite_cent: o.limite }));

export const esquemaMetaFin = z
  .object({
    titulo: z.string().trim().min(1).max(120),
    moeda,
    alvo: valor,
    conta_id: idOpcional,
    data_alvo: diaOpcional,
  })
  .transform((m) => ({ titulo: m.titulo, moeda: m.moeda, alvo_cent: m.alvo, conta_id: m.conta_id, data_alvo: m.data_alvo }));

export const esquemaMetaValor = z.object({ id: z.guid(), actual: valorOuZero });
