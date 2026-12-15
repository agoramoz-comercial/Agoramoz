import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';

/** Dados que o comprador escreve. O preço nunca vem daqui. */
export const pedidoCompraSchema = z.object({
  produtoId: z.string().regex(/^[a-z0-9-]{2,60}$/),
  nome: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(200),
  empresa: z.string().trim().max(160).optional().default(''),
  telefone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{0,24}$/)
    .optional()
    .default(''),
  idioma: z.enum(['pt', 'en']).default('pt'),
  /** «cartao» abre o PayPal já no formulário de cartão (sem conta PayPal). */
  metodo: z.enum(['paypal', 'cartao']).default('paypal'),
  aceito: z.literal(true),
  /** Campo-armadilha: um humano nunca o preenche. */
  fax: z.string().max(0).optional().default(''),
});
export type PedidoCompra = z.infer<typeof pedidoCompraSchema>;

export const VALIDADE_DOWNLOAD_DIAS = 7;
export const LIMITE_DOWNLOADS = 5;

/** Token de download: 256 bits aleatórios; na base só fica o hash. */
export function novoToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function tokenComForma(token: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(token);
}

export function expiraEm(agora: Date = new Date()): Date {
  return new Date(agora.getTime() + VALIDADE_DOWNLOAD_DIAS * 86_400_000);
}
