import 'server-only';
import { createHash } from 'node:crypto';
import { dbAdmin } from '@/lib/db/client';

export interface Convite {
  readonly user_id: string;
  readonly nome: string;
  readonly email: string;
}

const FORMA = /^[A-Za-z0-9_-]{43}$/;

export const hashDoConvite = (codigo: string): string | null => (FORMA.test(codigo) ? createHash('sha256').update(codigo).digest('hex') : null);

/** Quem foi convidado com este código; `null` se expirou, foi cancelado, já se usou ou nunca existiu. */
export async function lerConvite(codigo: string): Promise<Convite | null> {
  const hash = hashDoConvite(codigo);
  const db = dbAdmin();
  if (!hash || !db) return null;
  const { data, error } = await db.rpc('convite_valido', { p_hash: hash });
  return error ? null : ((data as Convite[] | null)?.[0] ?? null);
}
