import { ROTAS_COM_INGLES } from './rotas-leves';
import { caminhoNoIdioma } from './texto';

const temPar = (caminho: string) => ROTAS_COM_INGLES.has(caminho.replace(/\/+$/, '') || '/');

/**
 * IDIOMA-AUTO-01 — Que idioma mostrar a quem chega, sem lhe perguntar.
 *
 * Ordem dos sinais (o primeiro que decide ganha):
 *   1. A escolha da pessoa (cookie `idioma`, ou `?lang=` num link): sempre manda.
 *   2. O idioma do navegador (Accept-Language, com pesos q): é o que a pessoa lê.
 *      Português em qualquer variante → português; outro idioma → inglês.
 *   3. Sem idioma no navegador, o país do pedido (x-vercel-ip-country):
 *      países lusófonos → português; outros → inglês; desconhecido → português.
 *
 * Só se muda o idioma de quem chega a uma página PORTUGUESA que tenha par em
 * inglês. Nunca se redirige: robôs (o Google tem de ver as duas versões, ligadas
 * por hreflang), pedidos que não são navegação (POST, prefetch) nem quem está já
 * no inglês. O inglês nunca é empurrado para o português: um link partilhado
 * em inglês abre em inglês.
 */

export const COOKIE_IDIOMA = 'idioma';
export const COOKIE_AUTO = 'idioma_auto';

/** Países onde o português é língua oficial (CPLP) e Macau. */
export const PAISES_LUSOFONOS: ReadonlySet<string> = new Set(['MZ', 'PT', 'BR', 'AO', 'CV', 'GW', 'ST', 'TL', 'GQ', 'MO']);

const ROBOS =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|quora link|whatsapp|telegrambot|linkedinbot|twitterbot|discordbot|google-inspectiontool|lighthouse|headless|preview/i;

export type Idioma2 = 'pt' | 'en' | 'fr' | 'es' | 'de' | 'ar';
/** Línguas da página inicial (app/(v3)); o resto do site existe em pt e en. */
export const LINGUAS_INICIO: readonly Idioma2[] = ['pt', 'en', 'fr', 'es', 'de', 'ar'];
const PREFIXOS = ['/en', '/fr', '/es', '/de', '/ar'];
const ehLingua = (v: string | null | undefined): v is Idioma2 => !!v && (LINGUAS_INICIO as readonly string[]).includes(v);

/** O destino numa língua: a página inicial tem 6 línguas; as outras, só pt e en. */
function destinoEm(caminho: string, lingua: Idioma2): string {
  if (caminho === '/' && lingua !== 'pt') return `/${lingua}`;
  return caminhoNoIdioma(caminho, lingua === 'pt' ? 'pt' : 'en');
}

/** Os idiomas do navegador, do preferido para o menos preferido (só a parte principal: `pt-BR` → `pt`). */
export function idiomasDoNavegador(cabecalho: string | null | undefined): string[] {
  if (!cabecalho) return [];
  return cabecalho
    .split(',')
    .map((parte, ordem) => {
      const [tag = '', ...params] = parte.trim().split(';');
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      const peso = q ? Number(q.slice(2)) : 1;
      return { lingua: tag.trim().toLowerCase().split('-')[0] ?? '', peso: Number.isFinite(peso) ? peso : 0, ordem };
    })
    .filter((x) => x.lingua && x.lingua !== '*' && x.peso > 0)
    .sort((a, b) => b.peso - a.peso || a.ordem - b.ordem)
    .map((x) => x.lingua)
    .filter((l, i, todas) => todas.indexOf(l) === i);
}

export interface Pedido {
  readonly caminho: string;
  readonly metodo: string;
  readonly escolha?: string | null;
  readonly lang?: string | null;
  readonly acceptLanguage?: string | null;
  readonly pais?: string | null;
  readonly userAgent?: string | null;
  readonly prefetch?: boolean;
}

export type Decisao =
  | { readonly accao: 'nada'; readonly motivo: string; readonly gravar?: Idioma2 }
  | { readonly accao: 'redirigir'; readonly destino: string; readonly motivo: string; readonly gravar?: Idioma2; readonly automatico: boolean };

/** O idioma preferido pelos sinais automáticos (navegador, depois país). */
export function idiomaPreferido(acceptLanguage?: string | null, pais?: string | null): { idioma: Idioma2; motivo: string } {
  const primeiro = idiomasDoNavegador(acceptLanguage)[0];
  if (primeiro) return { idioma: ehLingua(primeiro) ? primeiro : 'en', motivo: `navegador-${primeiro}` };
  const p = (pais ?? '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(p)) return { idioma: 'pt', motivo: 'sem-sinal' };
  return PAISES_LUSOFONOS.has(p) ? { idioma: 'pt', motivo: `pais-${p}` } : { idioma: 'en', motivo: `pais-${p}` };
}

export function decidirIdioma(p: Pedido): Decisao {
  const caminho = p.caminho.replace(/\/+$/, '') || '/';
  const noEstrangeiro = PREFIXOS.some((x) => caminho === x || caminho.startsWith(`${x}/`));
  const lang = ehLingua(p.lang) ? p.lang : null;

  // `?lang=` num link: a escolha fica gravada e o URL limpa-se.
  if (lang) {
    const destino = lang !== 'pt' && !noEstrangeiro && temPar(caminho) ? destinoEm(caminho, lang) : p.caminho;
    return { accao: 'redirigir', destino, motivo: `escolha-link-${lang}`, gravar: lang, automatico: false };
  }
  if (p.metodo !== 'GET' && p.metodo !== 'HEAD') return { accao: 'nada', motivo: 'metodo' };
  if (p.prefetch) return { accao: 'nada', motivo: 'prefetch' };
  if (ROBOS.test(p.userAgent ?? '')) return { accao: 'nada', motivo: 'robo' };
  if (noEstrangeiro) return { accao: 'nada', motivo: 'ja-noutra-lingua' };
  if (p.escolha === 'pt') return { accao: 'nada', motivo: 'escolha-pt' };
  if (!temPar(caminho)) return { accao: 'nada', motivo: 'sem-versao-inglesa' };
  if (ehLingua(p.escolha)) return { accao: 'redirigir', destino: destinoEm(caminho, p.escolha), motivo: `escolha-${p.escolha}`, automatico: false };
  const pref = idiomaPreferido(p.acceptLanguage, p.pais);
  if (pref.idioma === 'pt') return { accao: 'nada', motivo: pref.motivo };
  return { accao: 'redirigir', destino: destinoEm(caminho, pref.idioma), motivo: pref.motivo, automatico: true };
}
