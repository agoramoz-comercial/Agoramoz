/**
 * FER-01 — Pesquisa nas Páginas Amarelas de Moçambique (paginasamarelas.co.mz),
 * página pública de resultados. Lemos só o nome, a categoria e a ligação de
 * cada empresa (dados de empresa, não de pessoas). Um pedido por termo, com
 * prazo curto; se o site falhar, o agente fica a saber que falhou.
 */

export const BASE_PA = 'https://www.paginasamarelas.co.mz';

export interface EmpresaPA {
  readonly id: string;
  readonly nome: string;
  readonly categoria: string;
  readonly url: string;
  readonly termo: string;
}

const desescapar = (s: string) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();

/** As empresas de uma página de resultados ou de categoria (sem repetidos). */
export function lerResultados(html: string, termo: string): EmpresaPA[] {
  const vistas = new Map<string, EmpresaPA>();
  const re = /<a [^>]*aria-label="([^"]+)"[^>]*href="(\/business-category\/([a-z0-9-]+)\/business-details\/(\d+)-[a-z0-9-]*)"/g;
  for (const m of html.matchAll(re)) {
    const [, nome, caminho, categoria, id] = m;
    if (!vistas.has(id!)) vistas.set(id!, { id: id!, nome: desescapar(nome!), categoria: categoria!.replace(/-/g, ' '), url: `${BASE_PA}${caminho}`, termo });
  }
  return [...vistas.values()];
}

/** Termos de pesquisa a partir dos setores-alvo (palavras simples, sem acentos, como o site espera). */
export const TERMOS_SETORES = [
  'logistica',
  'transportes',
  'construcao',
  'engenharia',
  'energia',
  'mineracao',
  'industria',
  'agricultura',
  'hotel',
  'seguros',
  'banco',
  'tecnologia',
];

export function termosDaPergunta(pergunta: string): string[] {
  const p = pergunta.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const pedidos = TERMOS_SETORES.filter((t) => p.includes(t.slice(0, 6)));
  return (pedidos.length ? pedidos : TERMOS_SETORES).slice(0, 8);
}

export function pedePaginasAmarelas(pergunta: string): boolean {
  return /p[aá]ginas?\s+am[ae]rel[ao]s|yellow\s*pages|paginasamarelas/i.test(pergunta);
}

export async function pesquisarPA(
  termos: readonly string[],
  opcoes: { fetch?: typeof fetch; prazoMs?: number } = {},
): Promise<{ empresas: EmpresaPA[]; falhas: string[] }> {
  const f = opcoes.fetch ?? fetch;
  const falhas: string[] = [];
  const listas = await Promise.all(
    termos.map(async (termo) => {
      try {
        const res = await f(`${BASE_PA}/search-results/${encodeURIComponent(termo)}`, {
          headers: { 'user-agent': 'Mozilla/5.0 (compatible; AgoramozAgente/1.0)' },
          signal: AbortSignal.timeout(opcoes.prazoMs ?? 15_000),
          cache: 'no-store',
        });
        if (!res.ok) throw new Error(String(res.status));
        return lerResultados(await res.text(), termo);
      } catch {
        falhas.push(termo);
        return [];
      }
    }),
  );
  const unicas = new Map<string, EmpresaPA>();
  for (const e of listas.flat()) if (!unicas.has(e.id)) unicas.set(e.id, e);
  return { empresas: [...unicas.values()], falhas };
}
