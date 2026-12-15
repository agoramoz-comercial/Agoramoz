/** Regras puras da gestão da loja (testáveis sem base nem sessão). */

export const TAMANHO_MAX_BYTES = 50 * 1024 * 1024;

const EXTENSOES = ['.zip', '.pdf', '.md', '.skill', '.tar.gz', '.tgz'];

export function extensaoPermitida(nome: string): boolean {
  const n = nome.toLowerCase();
  return EXTENSOES.some((e) => n.endsWith(e));
}

/** «97», «97.50», «97,50», «US$ 1 247» → cêntimos. Entre US$ 1 e US$ 100 000. */
export function lerPrecoUsd(texto: string): number | null {
  const limpo = texto.replace(/US\$|\$|\s/gi, '').replace(',', '.');
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(limpo)) return null;
  const cents = Math.round(Number(limpo) * 100);
  return cents >= 100 && cents <= 10_000_000 ? cents : null;
}

/** Caminho no bucket: `<produto>/<carimbo>-<nome-seguro>`; nunca sai da pasta do produto. */
export function caminhoDoFicheiro(produtoId: string, nome: string, agora = Date.now()): string {
  const seguro =
    nome
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/^[.-]+/, '')
      .slice(-100) || 'ficheiro';
  return `${produtoId}/${agora}-${seguro}`;
}
