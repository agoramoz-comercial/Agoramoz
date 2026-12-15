import 'server-only';
import { CATALOGO, precoEfectivoCents, type Produto } from '@/content/loja/catalogo';
import { dbAdmin } from '@/lib/db/client';
import { log } from '@/lib/log/logger';

/**
 * Catálogo em vigor = catálogo do código + o que a equipa muda em /admin/loja
 * (tabela `loja_produtos`, 0042). Se a base falhar, vale o catálogo do código
 * com a compra desligada (precoConfirmado do código, que é `false`).
 */

export interface FicheiroLoja {
  path: string;
  nome: string;
  bytes: number;
}

interface Linha {
  produto_id: string;
  preco_cents: number;
  preco_confirmado: boolean;
  ficheiros: FicheiroLoja[];
  updated_at: string;
}

export interface ProdutoEmVigor extends Produto {
  readonly ficheirosLoja: readonly FicheiroLoja[];
  readonly actualizadoEm: string | null;
}

/**
 * Junta o catálogo, a linha do admin e o prazo da oferta: depois de `ofertaAte`
 * o preço passa ao normal sozinho, mesmo que ninguém mexa no admin.
 */
export function fundir(p: Produto, l: Linha | undefined, agora: Date = new Date()): ProdutoEmVigor {
  const r = fundirLinha(p, l);
  return { ...r, precoCents: precoEfectivoCents(r, agora) };
}

function fundirLinha(p: Produto, l: Linha | undefined): ProdutoEmVigor {
  if (!l) return { ...p, ficheirosLoja: [], ficheiros: [], actualizadoEm: null };
  const ficheiros = Array.isArray(l.ficheiros) ? l.ficheiros.filter((f) => f && typeof f.path === 'string') : [];
  return {
    ...p,
    precoCents: l.preco_cents,
    precoConfirmado: l.preco_confirmado,
    ficheiros: ficheiros.map((f) => f.path),
    ficheirosLoja: ficheiros,
    actualizadoEm: l.updated_at,
  };
}

export async function produtosEmVigor(): Promise<ProdutoEmVigor[]> {
  const db = dbAdmin();
  let linhas: Linha[] = [];
  if (db) {
    const { data, error } = await db.from('loja_produtos').select('produto_id, preco_cents, preco_confirmado, ficheiros, updated_at');
    if (error) log.warn('loja.produtos', { errorCode: error.code ?? 'erro', outcome: 'fallback' });
    else linhas = (data ?? []) as Linha[];
  }
  const porId = new Map(linhas.map((l) => [l.produto_id, l]));
  return CATALOGO.map((p) => fundir(p, porId.get(p.id)));
}

export async function produtoEmVigor(id: string): Promise<ProdutoEmVigor | undefined> {
  return (await produtosEmVigor()).find((p) => p.id === id);
}
