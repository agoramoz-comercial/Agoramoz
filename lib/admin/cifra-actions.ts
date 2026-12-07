'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth/session';
import { dbAdmin } from '@/lib/db/client';
import { log } from '@/lib/log/logger';
import { chavesCrm } from '@/lib/seguranca/chaves-crm';
import { cifrar, indiceEmail } from '@/lib/seguranca/cifra';

export interface EstadoCifra {
  readonly ok: boolean;
  readonly mensagem: string;
}

/**
 * Cifra os contactos que já estavam na base (0027). Só administração.
 *
 * O cliente decifra o que lê, por isso cada linha chega em claro, cifrada ou
 * não, e volta cifrada com um IV novo: correr duas vezes não estraga nada.
 */
export async function cifrarContactosExistentes(): Promise<EstadoCifra> {
  await requireRole(['admin']);
  const chaves = chavesCrm();
  if (!chaves) return { ok: false, mensagem: 'Falta configurar CRM_CIFRA_CHAVE na Vercel.' };
  const sb = dbAdmin();
  if (!sb) return { ok: false, mensagem: 'A base não está configurada.' };

  const { data, error } = await sb.from('contacts').select('id, name, email, phone');
  if (error) return { ok: false, mensagem: 'Não foi possível ler os contactos.' };

  let feitos = 0;
  let falhas = 0;
  for (const c of (data ?? []) as { id: string; name: string; email: string | null; phone: string | null }[]) {
    if (c.name === '[ilegível]' || c.email === '[ilegível]' || (c.email !== null && !c.email.includes('@'))) {
      falhas++;
      continue;
    }
    const { error: e } = await sb
      .from('contacts')
      .update({
        name: cifrar(c.name, chaves),
        email: c.email ? cifrar(c.email, chaves) : null,
        normalized_email: c.email ? indiceEmail(c.email, chaves) : null,
        phone: c.phone ? cifrar(c.phone, chaves) : null,
      })
      .eq('id', c.id);
    if (e) falhas++;
    else feitos++;
  }
  log.info('crm.cifra.contactos', { outcome: falhas ? 'failed' : 'accepted', reason: `${feitos} cifrados, ${falhas} falhas` });
  revalidatePath('/admin/contactos');
  return falhas
    ? { ok: false, mensagem: `${feitos} contactos cifrados; ${falhas} não foram cifrados.` }
    : { ok: true, mensagem: `${feitos} contactos cifrados com AES-256-GCM.` };
}
