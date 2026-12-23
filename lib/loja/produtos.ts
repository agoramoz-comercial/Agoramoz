import 'server-only';
import { CATALOGO, precoEfectivoCents, type Produto } from '@/content/loja/catalogo';
import { dbAdmin } from '@/lib/db/client';
import { log } from '@/lib/log/logger';
import { esquemaConteudo, type ConteudoProduto } from './conteudo';

/**
 * Catálogo em vigor = catálogo do código + o que a equipa muda em /admin/loja
 * (tabela `loja_produtos`, 0042 e 0050): preço, ficheiros, textos, produtos
 * criados no painel e produtos retirados. Se a base falhar, vale o catálogo do
 * código com a compra desligada (precoConfirmado do código, que é `false`).
 */

export interface FicheiroLoja {
  path: string;
  nome: string;
  bytes: number;
}

export interface LinhaLoja {
  produto_id: string;
  preco_cents: number;
  preco_confirmado: boolean;
  ficheiros: FicheiroLoja[];
  updated_at: string;
  conteudo?: unknown;
  criado?: boolean;
  retirado_em?: string | null;
  revisao?: number;
}

export interface ProdutoEmVigor extends Produto {
  readonly ficheirosLoja: readonly FicheiroLoja[];
  readonly actualizadoEm: string | null;
  /** Criado no painel (não existe no catálogo do código). */
  readonly criado: boolean;
  /** Fora da loja: não aparece nem se compra, mas quem já pagou continua a receber. */
  readonly retirado: boolean;
  /** 0: ainda sem linha na base. */
  readonly revisao: number;
}

/**
 * Junta o catálogo, a linha do admin e o prazo da oferta: depois de `ofertaAte`
 * o preço passa ao normal sozinho, mesmo que ninguém mexa no admin.
 */
export function fundir(p: Produto, l: LinhaLoja | undefined, agora: Date = new Date()): ProdutoEmVigor {
  const r = fundirLinha(p, l);
  return { ...r, precoCents: precoEfectivoCents(r, agora) };
}

function lerConteudo(l: LinhaLoja): ConteudoProduto | null {
  if (l.conteudo === null || l.conteudo === undefined) return null;
  const r = esquemaConteudo.safeParse(l.conteudo);
  if (!r.success) log.warn('loja.produtos', { errorCode: 'conteudo', entityId: l.produto_id, outcome: 'fallback' });
  return r.success ? r.data : null;
}

function fundirLinha(p: Produto, l: LinhaLoja | undefined): ProdutoEmVigor {
  if (!l) return { ...p, ficheirosLoja: [], ficheiros: [], actualizadoEm: null, criado: false, retirado: false, revisao: 0 };
  const ficheiros = Array.isArray(l.ficheiros) ? l.ficheiros.filter((f) => f && typeof f.path === 'string') : [];
  const textos = lerConteudo(l);
  return {
    ...p,
    // O tipo decide a entrega: num produto do catálogo é sempre o do código.
    ...(textos ? { ...textos, tipo: l.criado ? textos.tipo : p.tipo, urgencia: textos.urgencia } : {}),
    precoCents: l.preco_cents,
    precoConfirmado: l.preco_confirmado,
    ficheiros: ficheiros.map((f) => f.path),
    ficheirosLoja: ficheiros,
    actualizadoEm: l.updated_at,
    criado: l.criado === true,
    retirado: Boolean(l.retirado_em),
    revisao: l.revisao ?? 1,
  };
}

/** Catálogo do código primeiro, pela ordem dele; depois os criados no painel. */
export function juntarCatalogo(linhas: readonly LinhaLoja[], agora: Date = new Date()): ProdutoEmVigor[] {
  const porId = new Map(linhas.map((l) => [l.produto_id, l]));
  const criados = linhas.flatMap((l) => {
    const c = l.criado && !CATALOGO.some((p) => p.id === l.produto_id) ? lerConteudo(l) : null;
    return c ? [fundir({ ...c, id: l.produto_id, precoCents: l.preco_cents, precoConfirmado: false, ficheiros: [] }, l, agora)] : [];
  });
  return [...CATALOGO.map((p) => fundir(p, porId.get(p.id), agora)), ...criados];
}

/** Tudo o que existe, incluindo o que foi retirado: painel, e-mails, downloads e nomes de encomendas antigas. */
export async function todosProdutos(): Promise<ProdutoEmVigor[]> {
  const db = dbAdmin();
  let linhas: LinhaLoja[] = [];
  if (db) {
    const { data, error } = await db
      .from('loja_produtos')
      .select('produto_id, preco_cents, preco_confirmado, ficheiros, updated_at, conteudo, criado, retirado_em, revisao')
      .order('produto_id');
    if (error) log.warn('loja.produtos', { errorCode: error.code ?? 'erro', outcome: 'fallback' });
    else linhas = (data ?? []) as LinhaLoja[];
  }
  return juntarCatalogo(linhas);
}

/** Só o que o público vê e pode comprar. */
export async function produtosEmVigor(): Promise<ProdutoEmVigor[]> {
  return (await todosProdutos()).filter((p) => !p.retirado);
}

export async function produtoEmVigor(id: string): Promise<ProdutoEmVigor | undefined> {
  return (await produtosEmVigor()).find((p) => p.id === id);
}

export async function produtoConhecido(id: string): Promise<ProdutoEmVigor | undefined> {
  return (await todosProdutos()).find((p) => p.id === id);
}

/** Nome actual de cada produto, para as listas de encomendas e recebimentos. */
export async function nomesDosProdutos(): Promise<Record<string, string>> {
  return Object.fromEntries((await todosProdutos()).map((p) => [p.id, p.nome]));
}
