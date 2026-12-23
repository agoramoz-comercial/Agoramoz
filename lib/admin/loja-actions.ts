'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { TODOS_PRODUTOS } from '@/content/loja/catalogo';
import { createSessionClient } from '@/lib/auth/client';
import { podeEscrever, requireRole, requireStaff } from '@/lib/auth/session';
import { serverEnv } from '@/lib/config/env';
import { dbAdmin } from '@/lib/db/client';
import { caminhoDoFicheiro, extensaoPermitida, lerPrecoUsd, TAMANHO_MAX_BYTES } from '@/lib/loja/admin-regras';
import { enderecoDoProduto, lerFormulario, type ValoresProduto } from '@/lib/loja/conteudo';
import { produtoConhecido, type FicheiroLoja } from '@/lib/loja/produtos';
import { log } from '@/lib/log/logger';
import { PALAVRA_ELIMINAR } from './diagnosticos-gestao';
import { executar, mensagemDe, voltarCom } from './executar';
import { ACCOES_PRODUTO } from './loja-gestao';

/**
 * Gestão da loja em /admin/loja: preço, confirmação, ficheiros e textos de cada
 * produto, criar, retirar e eliminar. Só admin e comercial escrevem. O upload vai do browser directamente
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
  for (const raiz of ['', '/en']) {
    revalidatePath(`${raiz}/diagnostico`);
    revalidatePath(`${raiz}/diagnostico/pagos`, 'layout');
  }
  revalidatePath('/sitemap.xml');
}

export async function guardarProduto(form: FormData): Promise<void> {
  const { s, db } = await sessaoQueEscreve();
  const id = String(form.get('produto') ?? '');
  const p = await produtoConhecido(id);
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
  if (!(await produtoConhecido(id))) return { ok: false, erro: 'Produto desconhecido.' };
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
  const p = await produtoConhecido(id);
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

// ── Criar, editar, retirar (0050) ─────────────────────────────────────────

/** `valores`: o que a pessoa escreveu, para um erro não lhe apagar o formulário. */
export type EstadoProduto = { readonly erro: string; readonly valores: ValoresProduto } | null;

export async function guardarTextosProduto(_: EstadoProduto, form: FormData): Promise<EstadoProduto> {
  await requireRole(['admin', 'comercial']);
  const valores: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === 'string' && !k.startsWith('$')) valores[k] = v;
  const falhou = (erro: string): EstadoProduto => ({ erro, valores });

  const existente = String(form.get('produto') ?? '');
  const actual = existente ? await produtoConhecido(existente) : undefined;
  if (existente && !actual) return falhou('Produto desconhecido.');
  // O tipo decide a entrega de quem já comprou: escolhe-se ao criar e não muda.
  if (actual) form.set('tipo', actual.tipo);

  const lido = lerFormulario(form);
  if (!lido.ok) return falhou(lido.erro);
  const id = actual?.id ?? enderecoDoProduto(lido.conteudo.nome);
  if (!id) return falhou('Escolha outro nome: este não dá para formar o endereço da página.');
  if (!actual && TODOS_PRODUTOS.some((p) => p.id === id)) return falhou('Já existe um produto com este nome. Escolha outro.');
  const cents = actual ? actual.precoCents : lerPrecoUsd(String(form.get('preco') ?? ''));
  if (cents === null) return falhou('Preço inválido. Use por exemplo 97 ou 97.50.');

  const sb = await createSessionClient();
  const { error } = await sb.rpc('guardar_produto_loja', {
    p_id: id,
    p_novo: !actual,
    p_revisao: actual ? Number(form.get('revisao')) || 0 : null,
    p_preco_cents: cents,
    p_conteudo: lido.conteudo,
  });
  if (error) {
    log.warn('admin.accao_recusada', { outcome: 'rejected', reason: 'guardar_produto_loja', errorCode: error.code ?? 'desconhecido' });
    return falhou(error.code === 'PGRST202' ? 'Falta aplicar a migração 0050 na base de dados.' : mensagemDe(error.code, error.message));
  }
  refrescar();
  redirect(`/admin/loja?ok=${actual ? 'textos' : 'criado'}`);
}

/** Retirar, pôr na loja ou eliminar. As regras (papel, encomendas) voltam a ser verificadas na RPC. */
export async function gerirProduto(form: FormData): Promise<void> {
  await requireRole(['admin', 'comercial']);
  const destino = '/admin/loja';
  const r = z.object({ accao: z.enum(ACCOES_PRODUTO), id: z.string().min(2).max(60) }).safeParse({ accao: form.get('accao'), id: form.get('ids') });
  if (!r.success) voltarCom(destino, 'Pedido inválido.');
  const { accao, id } = r.data;
  if (accao === 'eliminar' && String(form.get('confirmacao') ?? '').trim() !== PALAVRA_ELIMINAR)
    voltarCom(destino, `Escreva ${PALAVRA_ELIMINAR} para confirmar.`);
  const p = await produtoConhecido(id);
  if (!p) voltarCom(destino, 'Produto desconhecido.');
  const feito = (await executar('gerir_produto_loja', { p_id: id, p_accao: accao, p_preco_cents: p.precoCents }, destino, (c) =>
    c === 'PGRST202' ? 'Falta aplicar a migração 0050 na base de dados.' : undefined,
  )) as { ficheiros?: FicheiroLoja[] };

  const caminhos = (feito.ficheiros ?? []).map((f) => f.path).filter((c) => c.startsWith(`${id}/`));
  if (accao === 'eliminar' && caminhos.length > 0) {
    // O produto já saiu: um ficheiro que fique para trás regista-se, não desfaz a acção.
    const { error } = (await dbAdmin()?.storage.from(serverEnv().LOJA_BUCKET).remove(caminhos)) ?? { error: { message: 'sem-db' } };
    if (error) log.warn('loja.admin', { outcome: 'failed', reason: 'apagar-ficheiros' });
  }
  refrescar();
  redirect(`${destino}?ok=${accao}`);
}
