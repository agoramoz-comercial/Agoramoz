import { BASE_PAGOS, PAGOS_LIGADOS } from '@/lib/loja/rotas';
import type { MetadataRoute } from 'next';
import { CATALOGO } from '@/content/loja/catalogo';
import { produtosEmVigor } from '@/lib/loja/produtos';
import { COUNTRIES, COUNTRY_CODES, GLOBAL_CODES, SECTOR_PAGES, SOLUTIONS, mercadosDoSector } from '@/content/registry';
import { PERFIL } from '@/content/landing/perfil';
import { SOLUTIONS_EN } from '@/content/en/solutions';
import { absolute, alternativasDeIdioma } from '@/lib/seo/site';
import { caminhoNoIdioma } from '@/lib/i18n/texto';
import { ROTAS_BILINGUES } from '@/lib/i18n/rotas';
import { jornalLigado, listarPublicados } from '@/lib/news/jornal-servidor';
import { caminhoArtigo, caminhoDiploma, diplomas, LEI_VERIFICADA_EM } from '@/lib/civico/lei';
import { cursosPublicados } from '@/lib/cursos/leitura';

/**
 * A data da última alteração de CONTEÚDO de cada página sem data própria no
 * registry. Actualizar à mão quando o texto da página muda.
 *
 * Até ao lote G estas páginas levavam a hora do build: cada deploy declarava
 * todas como alteradas. O Google só confia no `lastmod` quando ele é
 * verídico — um que mente sempre ensina-o a ignorá-lo em todas as URL,
 * incluindo as que têm datas certas. Datas medidas no histórico do git.
 */
const REVISTO_EM = {
  '/': '2026-11-22',
  '/diagnostico': '2026-10-11',
  '/solucoes': '2026-10-11',
  '/como-trabalhamos': '2026-10-11',
  '/sobre': '2026-10-11',
  '/contactos': '2026-09-29',
  '/setores': '2026-10-11',
  '/seguranca-qualidade': '2026-10-11',
  '/faq': '2026-10-11',
  '/privacidade': '2026-11-13',
  '/global': '2026-10-11',
  '/news': '2026-09-30',
  '/civico': '2026-11-12',
  '/marcar': '2026-11-22',
  '/matrix': '2026-12-10',
  '/casos': '2026-12-15',
} as const;

const em = (rota: keyof typeof REVISTO_EM) => new Date(REVISTO_EM[rota]);

/** Gerado a partir do registry: uma nova vertical entra aqui sozinha. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const produtos = await produtosEmVigor();
  const statics: MetadataRoute.Sitemap = [
    { url: absolute('/'), lastModified: em('/'), priority: 1 },
    { url: absolute('/diagnostico'), lastModified: em('/diagnostico'), priority: 0.9 },
    { url: absolute('/perfil'), lastModified: new Date(PERFIL.updatedAt), priority: 0.8 },
    { url: absolute('/solucoes'), lastModified: em('/solucoes'), priority: 0.8 },
    { url: absolute('/como-trabalhamos'), lastModified: em('/como-trabalhamos'), priority: 0.6 },
    { url: absolute('/sobre'), lastModified: em('/sobre'), priority: 0.5 },
    { url: absolute('/contactos'), lastModified: em('/contactos'), priority: 0.5 },
    { url: absolute('/setores'), lastModified: em('/setores'), priority: 0.6 },
    { url: absolute('/seguranca-qualidade'), lastModified: em('/seguranca-qualidade'), priority: 0.5 },
    { url: absolute('/faq'), lastModified: em('/faq'), priority: 0.5 },
    { url: absolute('/privacidade'), lastModified: em('/privacidade'), priority: 0.2 },
    { url: absolute('/news'), lastModified: em('/news'), priority: 0.6 },
    { url: absolute('/civico'), lastModified: em('/civico'), priority: 0.7 },
    { url: absolute('/marcar'), lastModified: em('/marcar'), priority: 0.7 },
    { url: absolute('/matrix'), lastModified: em('/matrix'), priority: 0.6 },
    { url: absolute('/casos'), lastModified: em('/casos'), priority: 0.7 },
    { url: absolute('/diagnostico/pagos'), lastModified: em('/casos'), priority: 0.8 },
    ...produtos.map((p) => ({ url: absolute(`/diagnostico/pagos/${p.id}`), lastModified: em('/casos'), priority: 0.7 })),
    // Página inicial v3 nas línguas sem o resto do site (fr, es, de, ar).
    ...(['/fr', '/es', '/de', '/ar'] as const).map((url) => ({ url: absolute(url), lastModified: em('/'), priority: 0.6 })),
  ];

  /**
   * Nível de expansão: índice e dez mercados. Prioridade abaixo dos mercados de
   * operação de propósito — estas páginas afirmam intenção, aquelas afirmam
   * operação.
   */
  const globais: MetadataRoute.Sitemap = [
    { url: absolute('/global'), lastModified: em('/global'), priority: 0.6 },
    ...GLOBAL_CODES.map((code) => ({ url: absolute(`/global/${code}`), lastModified: em('/global'), priority: 0.5 })),
  ];

  const countries: MetadataRoute.Sitemap = COUNTRY_CODES.map((code) => ({
    url: absolute(`/${code}`),
    lastModified: new Date(COUNTRIES[code].updatedAt),
    priority: 0.8,
  }));

  const solutions: MetadataRoute.Sitemap = Object.values(SOLUTIONS).map((s) => ({
    url: absolute(`/solucoes/${s.slug}`),
    lastModified: new Date(s.updatedAt),
    priority: 0.7,
  }));

  const sectors: MetadataRoute.Sitemap = Object.values(SECTOR_PAGES).map((p) => ({
    url: absolute(`/${p.country}/${p.sector}`),
    lastModified: new Date(p.updatedAt),
    priority: 0.9,
  }));

  const portugues = [...statics, ...countries, ...solutions, ...sectors, ...globais];

  /**
   * As versões inglesas saem de `ROTAS_BILINGUES` — a lista que o seletor de
   * idioma e o hreflang também leem. Uma rota traduzida entra aqui sozinha, e
   * uma que não o esteja não pode entrar por engano. Cada uma herda a
   * prioridade e a data do seu par português.
   */
  // Os produtos retirados saem das duas línguas; os criados no painel entram nas duas.
  const PAGOS = '/diagnostico/pagos/';
  const bilinguesNoAr = [
    ...ROTAS_BILINGUES.filter((r) => !CATALOGO.some((p) => r === PAGOS + p.id)),
    ...produtos.map((p) => PAGOS + p.id),
  ];
  const porUrl = new Map(portugues.map((e) => [e.url, e]));
  const ingles: MetadataRoute.Sitemap = bilinguesNoAr.map((rota) => {
    const par = porUrl.get(absolute(rota));
    // As soluções inglesas têm data própria (foram escritas depois das portuguesas).
    const solucaoEn = rota.startsWith('/solucoes/') ? SOLUTIONS_EN[rota.slice('/solucoes/'.length) as keyof typeof SOLUTIONS_EN] : undefined;
    return {
      url: absolute(caminhoNoIdioma(rota, 'en')),
      lastModified: solucaoEn ? new Date(solucaoEn.updatedAt) : (par?.lastModified ?? em('/')),
      priority: par?.priority ?? 0.5,
    };
  });

  /**
   * hreflang no sitemap: o MESMO conjunto que cada página declara no `<head>`
   * (`buildMetadata`), para que as duas fontes nunca se contradigam — o par
   * PT/EN com `x-default` em português, e os mercados na home e nos países.
   */
  const MERCADOS = { 'pt-MZ': '/mz', 'pt-PT': '/pt', 'pt-BR': '/br', 'x-default': '/' } as const;
  const comMercados = new Set(['/', ...COUNTRY_CODES.map((c) => `/${c}`)]);
  const absolutos = (l: Record<string, string>) => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, absolute(v)]));
  const bilingues = new Set(bilinguesNoAr);
  const sectores = new Map(Object.values(SECTOR_PAGES).map((p) => [`/${p.country}/${p.sector}`, p.sector]));

  const hreflang = (rota: string, emIngles: boolean) => {
    const l: Record<string, string> = {};
    if (bilingues.has(rota)) Object.assign(l, alternativasDeIdioma(rota));
    if (!emIngles && comMercados.has(rota)) Object.assign(l, MERCADOS);
    const sector = !emIngles ? sectores.get(rota) : undefined;
    if (sector) Object.assign(l, mercadosDoSector(sector) ?? {});
    return Object.keys(l).length ? { alternates: { languages: absolutos(l) } } : {};
  };

  const caminho = (url: string) => new URL(url).pathname;
  const artigos = await artigosDoJornal();
  // A primeira página do jornal muda a cada artigo publicado: o seu lastmod é o
  // do artigo mais recente dessa edição (nunca anterior à revisão da página).
  const jornal = (e: MetadataRoute.Sitemap[number]) => {
    const edicao = caminho(e.url) === '/news' ? '/news/' : caminho(e.url) === '/en/news' ? '/en/news/' : null;
    if (!edicao) return e;
    const datas = artigos.filter((a) => caminho(a.url).startsWith(edicao)).map((a) => new Date(a.lastModified ?? 0).getTime());
    const base = new Date(e.lastModified ?? 0).getTime();
    return { ...e, lastModified: new Date(Math.max(base, ...datas)) };
  };
  return [
    ...[
      ...portugues.map((e) => ({ ...jornal(e), ...hreflang(caminho(e.url), false) })),
      ...ingles.map((e, i) => ({ ...jornal(e), ...hreflang(bilinguesNoAr[i]!, true) })),
    ].filter((e) => PAGOS_LIGADOS || !caminho(e.url).includes(BASE_PAGOS)),
    ...artigos,
    ...paginasDaLei(),
    ...(await paginasDosCursos()),
  ];
}

/**
 * Os artigos publicados do AGORAMOZ News, com a data REAL da última alteração.
 * Com o jornal desligado ou a base em baixo, ficam de fora — o resto do
 * sitemap nunca depende disto.
 */
async function artigosDoJornal(): Promise<MetadataRoute.Sitemap> {
  if (!jornalLigado()) return [];
  const [pt, en] = await Promise.all([listarPublicados('pt', null, 100), listarPublicados('en', null, 100)]);
  return [...(pt ?? []), ...(en ?? [])].map((a) => ({
    url: absolute(`${a.idioma === 'en' ? '/en' : ''}/news/${a.slug}`),
    lastModified: new Date(a.actualizado_em),
    priority: 0.5,
  }));
}

/**
 * As páginas da lei (D-47): o índice, as três leis e um artigo por página. O
 * `lastmod` é a data em que o texto foi extraído do Boletim da República —
 * verídico, como o resto deste ficheiro exige.
 */
function paginasDaLei(): MetadataRoute.Sitemap {
  const data = new Date(LEI_VERIFICADA_EM);
  return [
    { url: absolute('/civico/lei'), lastModified: data, priority: 0.6 },
    ...diplomas().flatMap((d) => [
      { url: absolute(caminhoDiploma(d.slug)), lastModified: data, priority: 0.6 },
      ...d.artigos.map((a) => ({ url: absolute(caminhoArtigo(d.slug, a.n)), lastModified: data, priority: 0.4 })),
    ]),
  ];
}

/**
 * Os cursos publicados (D-49), com a data real da última alteração. Sem base,
 * sem a 0022 ou sem cursos publicados, ficam de fora — incluindo o índice
 * `/cursos`, que vazio não é página para a pesquisa.
 */
async function paginasDosCursos(): Promise<MetadataRoute.Sitemap> {
  const cursos = await cursosPublicados();
  if (!cursos.length) return [];
  // Datas de calendário, sem hora (como o resto do sitemap).
  const dia = (iso: string) => new Date(iso.slice(0, 10));
  const recente = Math.max(...cursos.map((c) => dia(c.actualizado).getTime()));
  return [
    { url: absolute('/cursos'), lastModified: new Date(recente), priority: 0.6 },
    ...cursos.map((c) => ({ url: absolute(`/cursos/${c.slug}`), lastModified: dia(c.actualizado), priority: 0.5 })),
  ];
}
