'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { produto } from '@/content/loja/catalogo';
import { podeEscrever, requireStaff } from '@/lib/auth/session';
import { serverEnv } from '@/lib/config/env';
import { dbAdmin } from '@/lib/db/client';
import { caminhoDoFicheiro, extensaoPermitida, lerPrecoUsd, TAMANHO_MAX_BYTES } from '@/lib/loja/admin-regras';
import type { FicheiroLoja } from '@/lib/loja/produtos';
import { log } from '@/lib/log/logger';

/**
 * Gestão da loja em /admin/loja: preço, confirmação e ficheiros de cada
 * produto. Só admin e comercial escrevem. O upload vai do browser directamente
 * ao bucket privado com um URL assinado de uso único: o ficheiro não passa pela
 * função da Vercel (limite de 4,5 MB por pedido).
 */

const voltar = (q: string) => redirect(`/admin/loja?${q}`);

async function sessaoQueEscreve() {
  const s = await requireStaff();
  if (!podeEscrever(s.papel)) voltar('erro=Sem%20permiss%C3%A3o%20para%20alterar%20a%20loja.');
  const db = dbAdmin();
  if (!db) voltar('erro=Base%20de%20dados%20indispon%C3%ADvel.');
  return { s, db: db! };
}

async function linhaActual(db: NonNullable<ReturnType<typeof dbAdmin>>, id: string) {
  const { data } = await db.from('loja_produtos').select('preco_cents, preco_confirmado, ficheiros').eq('produto_id', id).maybeSingle();
  return data as { preco_cents: number; preco_confirmado: boolean; ficheiros: FicheiroLoja[] } | null;
}

function refrescar() {
  revalidatePath('/admin/loja');
  revalidatePath('/loja', 'layout');
  revalidatePath('/en/loja', 'layout');
}

export async function guardarProduto(form: FormData): Promise<void> {
  const { s, db } = await sessaoQueEscreve();
  const id = String(form.get('produto') ?? '');
  const p = produto(id);
  if (!p) return voltar('erro=Produto%20desconhecido.');
  const cents = lerPrecoUsd(String(form.get('preco') ?? ''));
  if (cents === null) return voltar('erro=Pre%C3%A7o%20inv%C3%A1lido.%20Use%20por%20exemplo%2097%20ou%2097.50.');
  const confirmado = form.get('confirmado') === 'on';
  const antes = await linhaActual(db, id);
  const { error } = await db.from('loja_produtos').upsert({
    produto_id: id,
    preco_cents: cents,
    preco_confirmado: confirmado,
    ficheiros: antes?.ficheiros ?? [],
    updated_at: new Date().toISOString(),
    updated_by: s.userId,
  });
  if (error) {
    log.error('loja.admin', { errorCode: error.code ?? 'erro', outcome: 'failed' });
    return voltar('erro=N%C3%A3o%20foi%20poss%C3%ADvel%20guardar.%20A%20migra%C3%A7%C3%A3o%200042%20foi%20aplicada%3F');
  }
  await db.from('audit_log').insert({
    actor_id: s.userId,
    actor_type: 'user',
    action: 'loja.produto',
    entity_type: 'loja_produto',
    entity_id: id,
    after: {
      preco_cents: cents,
      preco_confirmado: confirmado,
      antes: antes ? { preco_cents: antes.preco_cents, preco_confirmado: antes.preco_confirmado } : null,
    },
  });
  refrescar();
  voltar('ok=guardado');
}

export type PedidoUpload = { ok: true; url: string; path: string } | { ok: false; erro: string };

/** Passo 1 do upload: valida e devolve um URL assinado para o browser enviar o ficheiro. */
export async function pedirUpload(id: string, nome: string, bytes: number): Promise<PedidoUpload> {
  const s = await requireStaff();
  if (!podeEscrever(s.papel)) return { ok: false, erro: 'Sem permissão para alterar a loja.' };
  const db = dbAdmin();
  if (!db) return { ok: false, erro: 'Base de dados indisponível.' };
  if (!produto(id)) return { ok: false, erro: 'Produto desconhecido.' };
  if (!extensaoPermitida(nome)) return { ok: false, erro: 'Use .zip, .pdf, .md, .skill ou .tar.gz.' };
  if (!Number.isFinite(bytes) || bytes <= 0 || bytes > TAMANHO_MAX_BYTES) return { ok: false, erro: 'O ficheiro tem de ter até 50 MB.' };
  const path = caminhoDoFicheiro(id, nome);
  const { data, error } = await db.storage.from(serverEnv().LOJA_BUCKET).createSignedUploadUrl(path);
  if (error || !data?.signedUrl) {
    log.error('loja.upload', { errorCode: 'assinar', outcome: 'failed' });
    return { ok: false, erro: 'O armazenamento recusou o pedido. A migração 0042 (bucket) foi aplicada?' };
  }
  return { ok: true, url: data.signedUrl, path };
}

/** Passo 2: confirma que o ficheiro chegou ao bucket e junta-o ao produto. */
export async function confirmarUpload(id: string, path: string, nome: string): Promise<{ ok: boolean; erro?: string }> {
  const s = await requireStaff();
  if (!podeEscrever(s.papel)) return { ok: false, erro: 'Sem permissão.' };
  const db = dbAdmin();
  const p = produto(id);
  if (!db || !p || !path.startsWith(`${id}/`)) return { ok: false, erro: 'Pedido inválido.' };
  const pasta = path.slice(0, path.lastIndexOf('/'));
  const base = path.slice(path.lastIndexOf('/') + 1);
  const { data: lista } = await db.storage.from(serverEnv().LOJA_BUCKET).list(pasta, { search: base, limit: 5 });
  const obj = (lista ?? []).find((o) => o.name === base);
  if (!obj) return { ok: false, erro: 'O ficheiro não chegou ao armazenamento. Tente outra vez.' };
  const bytes = Number((obj.metadata as { size?: number } | null)?.size ?? 0);
  const antes = await linhaActual(db, id);
  const ficheiros = [...(antes?.ficheiros ?? []).filter((f) => f.path !== path), { path, nome: nome.slice(0, 120), bytes }];
  const { error } = await db.from('loja_produtos').upsert({
    produto_id: id,
    preco_cents: antes?.preco_cents ?? p.precoCents,
    preco_confirmado: antes?.preco_confirmado ?? false,
    ficheiros,
    updated_at: new Date().toISOString(),
    updated_by: s.userId,
  });
  if (error) return { ok: false, erro: 'Não foi possível registar o ficheiro.' };
  await db.from('audit_log').insert({
    actor_id: s.userId,
    actor_type: 'user',
    action: 'loja.ficheiro',
    entity_type: 'loja_produto',
    entity_id: id,
    after: { path, bytes },
  });
  refrescar();
  return { ok: true };
}

export async function removerFicheiro(form: FormData): Promise<void> {
  const { s, db } = await sessaoQueEscreve();
  const id = String(form.get('produto') ?? '');
  const path = String(form.get('path') ?? '');
  const antes = await linhaActual(db, id);
  if (!antes || !path.startsWith(`${id}/`)) return voltar('erro=Ficheiro%20desconhecido.');
  await db.storage.from(serverEnv().LOJA_BUCKET).remove([path]);
  await db
    .from('loja_produtos')
    .update({ ficheiros: antes.ficheiros.filter((f) => f.path !== path), updated_at: new Date().toISOString(), updated_by: s.userId })
    .eq('produto_id', id);
  await db
    .from('audit_log')
    .insert({ actor_id: s.userId, actor_type: 'user', action: 'loja.ficheiro-removido', entity_type: 'loja_produto', entity_id: id, after: { path } });
  refrescar();
  voltar('ok=removido');
}
