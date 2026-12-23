/** LOJA-05 — Retirar, repor e eliminar produtos (0050). Regras puras, partilhadas pelo ecrã, pela acção e pelos testes. */
export const ACCOES_PRODUTO = ['retirar', 'repor', 'eliminar'] as const;
export type AccaoProduto = (typeof ACCOES_PRODUTO)[number];

/** Eliminar: só admin, e só o que foi criado no painel e nunca teve encomendas (a base volta a verificar). */
export function accoesProduto(p: { retirado: boolean; criado: boolean }, papel: string, temEncomendas: boolean): AccaoProduto[] {
  if (papel !== 'admin' && papel !== 'comercial') return [];
  return [p.retirado ? 'repor' : 'retirar', ...(papel === 'admin' && p.criado && !temEncomendas ? (['eliminar'] as const) : [])];
}
