'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { podeEscrever, requireStaff } from '@/lib/auth/session';
import { dbAdmin } from '@/lib/db/client';
import { CASOS_BUCKET, caminhoDoLogo, lerUrl, slug, tipoDoLogo } from '@/lib/casos/regras';
import { log } from '@/lib/log/logger';

/**
 * Gestão dos Casos em /admin/casos: sectores e clientes com logótipo.
 * Só admin e comercial escrevem. O logótipo vai do browser directamente ao
 * bucket público `casos-logos` com um URL assinado de uso único.
 */

type Db = NonNullable<ReturnType<typeof dbAdmin>>;
const voltar = (sector: string, q: string): never => redirect(`/admin/casos?sector=${encodeURIComponent(sector)}&${q}`);
const erro = (sector: string, texto: string) => voltar(sector, `erro=${encodeURIComponent(texto)}`);

async function sessaoQueEscreve(sector: string) {
  const s = await requireStaff();
  if (!podeEscrever(s.papel)) erro(sector, 'Sem permissão para alterar os casos.');
  const db = dbAdmin();
  if (!db) erro(sector, 'Base de dados indisponível.');
  return { s, db: db as Db };
}

function refrescar() {
  revalidatePath('/admin/casos');
  revalidatePath('/casos');
  revalidatePath('/en/casos');
}

async function auditar(db: Db, actor: string, action: string, id: string, after?: Record<string, unknown>) {
  await db.from('audit_log').insert({ actor_id: actor, actor_type: 'user', action, entity_type: 'caso', entity_id: id, after: after ?? null });
}

const txt = (f: FormData, k: string, max: number) =>
  String(f.get(k) ?? '')
    .trim()
    .slice(0, max);
const int = (f: FormData, k: string) => {
  const n = Number.parseInt(String(f.get(k) ?? '0'), 10);
  return Number.isFinite(n) ? Math.max(-999, Math.min(999, n)) : 0;
};

export async function criarSector(form: FormData): Promise<void> {
  const nome = txt(form, 'nome_pt', 80);
  const id = slug(nome);
  const { s, db } = await sessaoQueEscreve(id);
  if (nome.length < 2 || !id) return erro('', 'Indique o nome do sector.');
  const { error } = await db.from('casos_sectores').insert({ id, nome_pt: nome, nome_en: txt(form, 'nome_en', 80), ordem: int(form, 'ordem') });
  if (error) {
    log.error('casos.sector', { errorCode: error.code ?? 'erro', outcome: 'failed' });
    return erro('', error.code === '23505' ? 'Já existe um sector com esse nome.' : 'Não foi possível criar. A migração 0045 foi aplicada?');
  }
  await auditar(db, s.userId, 'casos.sector_criar', id);
  refrescar();
  voltar(id, 'ok=sector');
}

export async function guardarSector(form: FormData): Promise<void> {
  const id = txt(form, 'id', 60);
  const { s, db } = await sessaoQueEscreve(id);
  const nome = txt(form, 'nome_pt', 80);
  if (nome.length < 2) return erro(id, 'O nome em português é obrigatório.');
  const dados = {
    nome_pt: nome,
    nome_en: txt(form, 'nome_en', 80),
    descricao_pt: txt(form, 'descricao_pt', 400),
    descricao_en: txt(form, 'descricao_en', 400),
    ordem: int(form, 'ordem'),
    visivel: form.get('visivel') === 'on',
    actualizado_em: new Date().toISOString(),
  };
  const { error } = await db.from('casos_sectores').update(dados).eq('id', id);
  if (error) return erro(id, 'Não foi possível guardar o sector.');
  await auditar(db, s.userId, 'casos.sector_guardar', id, { visivel: dados.visivel });
  refrescar();
  voltar(id, 'ok=guardado');
}

export async function apagarSector(form: FormData): Promise<void> {
  const id = txt(form, 'id', 60);
  const { s, db } = await sessaoQueEscreve(id);
  const { data } = await db.from('casos_clientes').select('logo_path').eq('sector_id', id);
  const paths = (data ?? []).map((c) => c.logo_path as string | null).filter((p): p is string => !!p);
  if (paths.length) await db.storage.from(CASOS_BUCKET).remove(paths);
  const { error } = await db.from('casos_sectores').delete().eq('id', id);
  if (error) return erro(id, 'Não foi possível apagar o sector.');
  await auditar(db, s.userId, 'casos.sector_apagar', id, { clientes: paths.length });
  refrescar();
  redirect('/admin/casos?ok=apagado');
}

export type PedidoLogo = { ok: true; url: string; path: string } | { ok: false; erro: string };

/** Passo 1: valida o ficheiro e devolve um URL assinado para o browser o enviar. */
export async function pedirUploadLogo(sector: string, nome: string, bytes: number): Promise<PedidoLogo> {
  const s = await requireStaff();
  if (!podeEscrever(s.papel)) return { ok: false, erro: 'Sem permissão.' };
  const db = dbAdmin();
  if (!db) return { ok: false, erro: 'Base de dados indisponível.' };
  if (!tipoDoLogo(nome, bytes)) return { ok: false, erro: 'Use PNG ou WebP sem fundo, até 1 MB.' };
  const { data: sec } = await db.from('casos_sectores').select('id').eq('id', sector).maybeSingle();
  if (!sec) return { ok: false, erro: 'Sector desconhecido.' };
  const path = caminhoDoLogo(sector, slug(nome.replace(/\.[^.]+$/, '')) || 'logo', nome);
  const { data, error } = await db.storage.from(CASOS_BUCKET).createSignedUploadUrl(path);
  if (error || !data?.signedUrl) return { ok: false, erro: 'O armazenamento recusou o pedido. A migração 0045 (bucket) foi aplicada?' };
  return { ok: true, url: data.signedUrl, path };
}

/** Passo 2: confirma que o logótipo chegou e cria (ou actualiza) o cliente. */
export async function registarCliente(entrada: {
  sector: string;
  nome: string;
  url: string;
  ordem: number;
  path: string;
  cliente?: string;
}): Promise<{ ok: boolean; erro?: string }> {
  const s = await requireStaff();
  if (!podeEscrever(s.papel)) return { ok: false, erro: 'Sem permissão.' };
  const db = dbAdmin();
  if (!db) return { ok: false, erro: 'Base de dados indisponível.' };
  const nome = entrada.nome.trim().slice(0, 120);
  if (!entrada.cliente && nome.length < 2) return { ok: false, erro: 'Indique o nome da empresa.' };
  const url = lerUrl(entrada.url ?? '');
  if (url === false) return { ok: false, erro: 'A ligação tem de começar por https://' };
  if (!entrada.path.startsWith(`${entrada.sector}/`)) return { ok: false, erro: 'Pedido inválido.' };
  const pasta = entrada.sector;
  const base = entrada.path.slice(pasta.length + 1);
  const { data: lista } = await db.storage.from(CASOS_BUCKET).list(pasta, { search: base, limit: 5 });
  if (!(lista ?? []).some((o) => o.name === base)) return { ok: false, erro: 'O logótipo não chegou ao armazenamento. Tente outra vez.' };

  if (entrada.cliente) {
    const { data: antes } = await db.from('casos_clientes').select('logo_path').eq('id', entrada.cliente).maybeSingle();
    const { error } = await db.from('casos_clientes').update({ logo_path: entrada.path }).eq('id', entrada.cliente);
    if (error) return { ok: false, erro: 'Não foi possível trocar o logótipo.' };
    if (antes?.logo_path) await db.storage.from(CASOS_BUCKET).remove([antes.logo_path as string]);
    await auditar(db, s.userId, 'casos.logo_trocar', entrada.cliente);
  } else {
    const ordem = Math.max(-999, Math.min(999, Math.trunc(entrada.ordem || 0)));
    const { data, error } = await db
      .from('casos_clientes')
      .insert({ sector_id: entrada.sector, nome, url, ordem, logo_path: entrada.path })
      .select('id')
      .single();
    if (error || !data) return { ok: false, erro: 'Não foi possível criar o cliente.' };
    await auditar(db, s.userId, 'casos.cliente_criar', data.id as string, { sector: entrada.sector });
  }
  refrescar();
  return { ok: true };
}

export async function guardarCliente(form: FormData): Promise<void> {
  const sector = txt(form, 'sector', 60);
  const id = txt(form, 'id', 40);
  const { s, db } = await sessaoQueEscreve(sector);
  const nome = txt(form, 'nome', 120);
  const url = lerUrl(txt(form, 'url', 300));
  if (nome.length < 2) return erro(sector, 'Indique o nome da empresa.');
  if (url === false) return erro(sector, 'A ligação tem de começar por https://');
  const { error } = await db
    .from('casos_clientes')
    .update({ nome, url, ordem: int(form, 'ordem'), visivel: form.get('visivel') === 'on' })
    .eq('id', id)
    .eq('sector_id', sector);
  if (error) return erro(sector, 'Não foi possível guardar o cliente.');
  await auditar(db, s.userId, 'casos.cliente_guardar', id);
  refrescar();
  voltar(sector, 'ok=cliente');
}

export async function apagarCliente(form: FormData): Promise<void> {
  const sector = txt(form, 'sector', 60);
  const id = txt(form, 'id', 40);
  const { s, db } = await sessaoQueEscreve(sector);
  const { data } = await db.from('casos_clientes').select('logo_path').eq('id', id).maybeSingle();
  const { error } = await db.from('casos_clientes').delete().eq('id', id).eq('sector_id', sector);
  if (error) return erro(sector, 'Não foi possível remover o cliente.');
  if (data?.logo_path) await db.storage.from(CASOS_BUCKET).remove([data.logo_path as string]);
  await auditar(db, s.userId, 'casos.cliente_apagar', id);
  refrescar();
  voltar(sector, 'ok=removido');
}
