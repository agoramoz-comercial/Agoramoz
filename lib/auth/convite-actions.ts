'use server';

import { redirect } from 'next/navigation';
import { dbAdmin } from '@/lib/db/client';
import { log } from '@/lib/log/logger';
import { createSessionClient } from './client';
import { hashDoConvite, lerConvite } from './convite';
import { MAXIMO, MINIMO } from './palavra-passe';

/**
 * EQUIPA-03 — Aceitar o convite: define a palavra-passe e só depois gasta o
 * código e abre o acesso. Por esta ordem, uma falha a meio deixa o convite
 * válido para tentar outra vez, e nunca um acesso aberto sem palavra-passe.
 */
export async function aceitarConvite(form: FormData): Promise<void> {
  const codigo = String(form.get('c') ?? '');
  const nova = String(form.get('nova') ?? '');
  const voltar = (erro: string): never => redirect(`/admin/convite?c=${encodeURIComponent(codigo)}&erro=${erro}`);

  const convite = await lerConvite(codigo);
  const hash = hashDoConvite(codigo);
  const db = dbAdmin();
  if (!convite || !hash || !db) return voltar('convite');
  if (nova.length < MINIMO) return voltar('curta');
  if (nova.length > MAXIMO) return voltar('longa');
  if (nova !== String(form.get('confirmacao') ?? '')) return voltar('diferentes');

  const { error } = await db.auth.admin.updateUserById(convite.user_id, { password: nova, email_confirm: true });
  if (error) {
    log.warn('equipa.aceitar', { outcome: 'rejected', reason: 'palavra-passe', errorCode: error.code ?? 'desconhecido' });
    return voltar('recusada');
  }
  const { error: erroAceitar } = await db.rpc('aceitar_convite', { p_hash: hash });
  if (erroAceitar) {
    log.warn('equipa.aceitar', { outcome: 'rejected', errorCode: erroAceitar.code ?? 'desconhecido' });
    return voltar('convite');
  }
  log.info('equipa.aceitar', { outcome: 'accepted', entityType: 'perfil', entityId: convite.user_id });

  const { error: erroEntrar } = await (await createSessionClient()).auth.signInWithPassword({ email: convite.email, password: nova });
  redirect(erroEntrar ? '/admin/entrar' : '/admin');
}
