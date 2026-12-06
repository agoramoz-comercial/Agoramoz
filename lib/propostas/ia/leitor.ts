import { urlPublico } from '@/lib/cursos/fontes-ia';

/**
 * Lê o website do cliente para a proposta com IA.
 *
 * Daqui, nunca do motor: o motor recebe o texto das páginas e cada facto
 * «verificado» tem de citar uma frase que esteja mesmo numa delas
 * (`verificarCitacoes`). Se o motor lesse a página sozinho, não havia como
 * provar que a frase lá está.
 *
 * Segurança: só https público (`urlPublico`), redireccionamentos seguidos à
 * mão e reconferidos, só páginas do mesmo domínio, tamanho e tempo limitados.
 */

export interface Pagina {
  readonly url: string;
  readonly titulo: string;
  readonly texto: string;
}

export interface Leitura {
  readonly paginas: readonly Pagina[];
  /** O que não se conseguiu ler e porquê (para o ecrã, sem conteúdo). */
  readonly falhas: readonly string[];
}

const MAX_BYTES = 1_500_000;
const MAX_TEXTO = 7_000;
const MAX_PAGINAS = 6;
const MAX_REDIRECCOES = 3;
const TEMPO_MS = 10_000;

/** Páginas que dizem mais sobre a empresa; a ordem é a prioridade. */
const INTERESSANTES = [
  /sobre|about|quem-somos|empresa|company|historia/i,
  /servic|service|solu[cç]|solution|o-que-fazemos|what-we-do/i,
  /produt|product/i,
  /cliente|client|case|portfolio|projec|project/i,
  /pre[cç]o|pricing|planos|plans/i,
  /equipa|team|carreira|career|vagas|jobs/i,
  /contact/i,
];

/** Um endereço escrito à pressa («empresa.co.mz») passa a https. */
export function normalizarWebsite(entrada: string): URL | null {
  const t = entrada.trim();
  if (!t) return null;
  return urlPublico(/^https?:\/\//i.test(t) ? t.replace(/^http:/i, 'https:') : `https://${t}`);
}

const ENTIDADES: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function descodificar(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ' ';
    }
    return ENTIDADES[e.toLowerCase()] ?? m;
  });
}

/** HTML → texto corrido, sem scripts, estilos nem menus repetidos. */
export function textoDoHtml(html: string): { titulo: string; texto: string } {
  const titulo = descodificar(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  const descricao = /<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i.exec(html)?.[1] ?? '';
  const corpo = html
    .replace(/<(head|title|script|style|noscript|svg|template|iframe)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/section|\/article|\/tr)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  const texto = descodificar(`${descricao}\n${corpo}`)
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 1)
    .join('\n');
  return { titulo: titulo.slice(0, 200), texto: texto.slice(0, MAX_TEXTO) };
}

/** Ligações internas (mesmo domínio, sem www) por ordem de interesse. */
export function ligacoesInternas(html: string, base: URL): URL[] {
  const dominio = (h: string) => h.replace(/^www\./, '');
  const vistas = new Set<string>([base.href.replace(/#.*$/, '')]);
  const achadas: { url: URL; peso: number }[] = [];
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["']/gi)) {
    let u: URL;
    try {
      u = new URL(descodificar(m[1]!), base);
    } catch {
      continue;
    }
    u.hash = '';
    if (u.protocol === 'http:') u.protocol = 'https:';
    if (dominio(u.hostname) !== dominio(base.hostname) || vistas.has(u.href)) continue;
    if (/\.(pdf|jpe?g|png|gif|webp|svg|zip|docx?|xlsx?|mp4|mp3)$/i.test(u.pathname)) continue;
    const peso = INTERESSANTES.findIndex((r) => r.test(u.pathname));
    if (peso < 0) continue;
    vistas.add(u.href);
    achadas.push({ url: u, peso });
  }
  return achadas.sort((a, b) => a.peso - b.peso).map((a) => a.url);
}

async function obter(f: typeof fetch, inicio: URL): Promise<{ url: URL; html: string } | string> {
  let url: URL | null = inicio;
  for (let n = 0; n <= MAX_REDIRECCOES && url; n += 1) {
    let r: Response;
    try {
      r = await f(url.href, {
        redirect: 'manual',
        signal: AbortSignal.timeout(TEMPO_MS),
        headers: { accept: 'text/html,application/xhtml+xml', 'user-agent': 'AGORAMOZ-propostas/1.0 (leitura do website do cliente)' },
        cache: 'no-store',
      });
    } catch {
      return 'não respondeu';
    }
    if (r.status >= 300 && r.status < 400) {
      await r.body?.cancel().catch(() => undefined);
      const destino = r.headers.get('location');
      url = destino ? urlPublico(new URL(destino, url).href.replace(/^http:/i, 'https:')) : null;
      if (!url) return 'redirecciona para um endereço não público';
      continue;
    }
    if (!r.ok) {
      await r.body?.cancel().catch(() => undefined);
      return `respondeu ${r.status}`;
    }
    if (!/html/i.test(r.headers.get('content-type') ?? 'text/html')) {
      await r.body?.cancel().catch(() => undefined);
      return 'não é uma página HTML';
    }
    const corpo = await lerLimitado(r);
    return { url, html: corpo };
  }
  return 'redireccionamentos a mais';
}

async function lerLimitado(r: Response): Promise<string> {
  if (!r.body) return '';
  const leitor = r.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    partes.push(value);
    if (total >= MAX_BYTES) {
      await leitor.cancel().catch(() => undefined);
      break;
    }
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(Buffer.concat(partes));
}

/** A página inicial e até cinco páginas internas, em paralelo. */
export async function lerWebsite(entrada: string, f: typeof fetch = fetch): Promise<Leitura> {
  const inicio = normalizarWebsite(entrada);
  if (!inicio) return { paginas: [], falhas: ['O endereço do website não é válido ou não é público.'] };
  const falhas: string[] = [];
  const primeira = await obter(f, inicio);
  if (typeof primeira === 'string') return { paginas: [], falhas: [`${inicio.hostname}: ${primeira}.`] };
  const paginas: Pagina[] = [];
  const t = textoDoHtml(primeira.html);
  if (t.texto.length >= 80) paginas.push({ url: primeira.url.href, ...t });
  else falhas.push(`${primeira.url.href}: quase sem texto (site feito só em JavaScript?).`);

  const internas = ligacoesInternas(primeira.html, primeira.url).slice(0, MAX_PAGINAS - 1);
  const lidas = await Promise.all(internas.map((u) => obter(f, u)));
  lidas.forEach((l, i) => {
    if (typeof l === 'string') falhas.push(`${internas[i]!.href}: ${l}.`);
    else {
      const ti = textoDoHtml(l.html);
      if (ti.texto.length >= 80 && !paginas.some((p) => p.url === l.url.href)) paginas.push({ url: l.url.href, ...ti });
    }
  });
  return { paginas, falhas };
}
