'use server';

import { createHash, randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createSessionClient } from '@/lib/auth/client';
import { PAPEIS, requireRole } from '@/lib/auth/session';
import { dbAdmin } from '@/lib/db/client';
import { log } from '@/lib/log/logger';
import { SITE_URL } from '@/lib/seo/site';
import { enviarConvite } from './equipa-email';
import { ACCOES_PERFIL, type ContaEquipa } from './equipa-gestao';
import { executar, mensagemDe, voltarCom } from './executar';

const EQUIPA = '/admin/equipa';

const pedido = z.object({
  nome: z.string().trim().min(2, 'Escreva o nome da pessoa.').max(120, 'O nome é demasiado longo.'),
  email: z.string().trim().toLowerCase().email('Escreva um e-mail válido.').max(254, 'O e-mail é demasiado longo.'),
  papel: z.enum(PAPEIS, { message: 'Escolha o papel.' }),
});

export type EstadoConvite = { readonly erro: string; readonly nome: string; readonly email: string; readonly papel: string } | null;

/** O código vai só no e-mail; a base guarda o hash. */
function novoCodigo() {
  const codigo = randomBytes(32).toString('base64url');
  return { ligacao: `${SITE_URL}/admin/convite?c=${codigo}`, hash: createHash('sha256').update(codigo).digest('hex') };
}

/**
 * EQUIPA-02 — Convite por e-mail: conta sem palavra-passe → perfil sem acesso →
 * e-mail. `createUser` recusa um e-mail que já exista, por isso o que se apaga
 * em caso de falha é sempre a conta criada neste pedido.
 */
export async function convidar(_: EstadoConvite, form: FormData): Promise<EstadoConvite> {
  await requireRole(['admin']);
  const escrito = { nome: String(form.get('nome') ?? ''), email: String(form.get('email') ?? ''), papel: String(form.get('papel') ?? '') };
  const falhou = (erro: string): EstadoConvite => ({ erro, ...escrito });
  const r = pedido.safeParse(escrito);
  if (!r.success) return falhou(r.error.issues[0]?.message ?? 'Reveja os campos.');
  const admin = dbAdmin();
  if (!admin) return falhou('Base de dados indisponível.');

  const { data, error } = await admin.auth.admin.createUser({ email: r.data.email, email_confirm: false, app_metadata: { equipa: true } });
  if (error || !data.user) {
    log.warn('equipa.convite', { outcome: 'rejected', errorCode: error?.code ?? 'sem-dados' });
    return falhou(
      error?.code === 'email_exists'
        ? 'Já existe uma conta com este e-mail. Se a pessoa foi removida, use «Repor acesso» na lista; caso contrário, convide outro endereço.'
        : 'Não foi possível criar a conta. Tente de novo.',
    );
  }

  const { ligacao, hash } = novoCodigo();
  const sb = await createSessionClient();
  const { error: erroPerfil } = await sb.rpc('convidar_perfil', { p_user: data.user.id, p_nome: r.data.nome, p_papel: r.data.papel, p_hash: hash });
  if (erroPerfil) {
    await admin.auth.admin.deleteUser(data.user.id);
    log.warn('equipa.convite', { outcome: 'rejected', errorCode: erroPerfil.code ?? 'perfil' });
    return falhou(erroPerfil.code === 'PGRST202' ? 'Falta aplicar a migração 0050 na base de dados.' : mensagemDe(erroPerfil.code, erroPerfil.message));
  }

  const enviado = await enviarConvite({ para: r.data.email, nome: r.data.nome, papel: r.data.papel, ligacao });
  revalidatePath(EQUIPA);
  if (!enviado) voltarCom(EQUIPA, 'O convite ficou criado, mas o e-mail não saiu. Use «Reenviar convite» na lista.');
  redirect(`${EQUIPA}?ok=convidado`);
}

export async function reenviarConvite(form: FormData): Promise<void> {
  await requireRole(['admin']);
  const id = z.string().uuid().safeParse(form.get('id'));
  if (!id.success) voltarCom(EQUIPA, 'Pedido inválido.');
  const sb = await createSessionClient();
  const [{ data: contas }, { data: perfil }] = await Promise.all([
    sb.rpc('equipa_contas'),
    sb.from('profiles').select('display_name, role').eq('id', id.data).maybeSingle(),
  ]);
  const conta = ((contas ?? []) as ContaEquipa[]).find((c) => c.id === id.data);
  if (!conta || !perfil) voltarCom(EQUIPA, 'Convite não encontrado.');
  const { ligacao, hash } = novoCodigo();
  await executar('renovar_convite', { p_user: id.data, p_hash: hash }, EQUIPA);
  const enviado = await enviarConvite({ para: conta.email, nome: String(perfil.display_name), papel: String(perfil.role), ligacao });
  revalidatePath(EQUIPA);
  if (!enviado) voltarCom(EQUIPA, 'O e-mail não saiu. Tente reenviar daqui a uns minutos.');
  redirect(`${EQUIPA}?ok=reenviado`);
}

/** Remover, repor ou cancelar um convite. O último administrador é protegido na RPC, com as linhas trancadas. */
export async function gerirPerfil(form: FormData): Promise<void> {
  await requireRole(['admin']);
  const r = z.object({ accao: z.enum(ACCOES_PERFIL), id: z.string().uuid() }).safeParse({ accao: form.get('accao'), id: form.get('ids') });
  if (!r.success) voltarCom(EQUIPA, 'Pedido inválido.');
  await executar('gerir_perfil', { p_user: r.data.id, p_accao: r.data.accao }, EQUIPA, (c) =>
    c === 'PGRST202' ? 'Falta aplicar a migração 0050 na base de dados.' : undefined,
  );
  revalidatePath(EQUIPA);
  redirect(`${EQUIPA}?ok=${r.data.accao}`);
}
