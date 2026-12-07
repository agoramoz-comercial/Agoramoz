/**
 * ENR-01 — Enriquecimento da organização a partir do site público do domínio.
 *
 * O que o Clearbit/ZoomInfo dão pago, aqui a partir do que a própria empresa
 * publica: nome, descrição, redes sociais, telefones e e-mails genéricos do
 * site. Só lê páginas públicas, não guarda nada sozinho e mostra a fonte.
 */

export interface Enriquecimento {
  readonly url: string;
  readonly nome: string | null;
  readonly descricao: string | null;
  readonly lingua: string | null;
  readonly redes: readonly { rede: string; url: string }[];
  readonly telefones: readonly string[];
  readonly emails: readonly string[];
}

/** Só domínios públicos com ponto, sem IPs, portas nem caminhos: nada de pedidos à rede interna. */
export function dominioValido(d: unknown): d is string {
  if (typeof d !== 'string') return false;
  const x = d.trim().toLowerCase();
  if (x.length > 253 || /^\d+(\.\d+){3}$/.test(x) || x === 'localhost' || x.endsWith('.local') || x.endsWith('.internal')) return false;
  return /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(x);
}

const REDES: readonly [string, RegExp][] = [
  ['LinkedIn', /https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/(?:company|in|school)\/[^\s"'<>?#]+/i],
  ['Facebook', /https?:\/\/(?:www\.|m\.)?facebook\.com\/[^\s"'<>?#]+/i],
  ['Instagram', /https?:\/\/(?:www\.)?instagram\.com\/[^\s"'<>?#]+/i],
  ['X', /https?:\/\/(?:www\.)?(?:twitter|x)\.com\/[^\s"'<>?#]+/i],
  ['YouTube', /https?:\/\/(?:www\.)?youtube\.com\/[^\s"'<>?#]+/i],
];

const entidades = (t: string) =>
  t
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();

function meta(html: string, chave: string): string | null {
  const re = new RegExp(`<meta[^>]+(?:name|property)=["']${chave}["'][^>]*>`, 'i');
  const tag = re.exec(html)?.[0];
  const v = tag ? /content=["']([^"']*)["']/i.exec(tag)?.[1] : undefined;
  return v ? entidades(v).slice(0, 300) || null : null;
}

export function lerSite(html: string, url: string, dominio: string): Enriquecimento {
  const titulo = /<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1];
  const redes = REDES.flatMap(([rede, re]) => {
    const m = re.exec(html)?.[0];
    return m ? [{ rede, url: m.replace(/[),.;]+$/, '') }] : [];
  });
  const telefones = [...new Set([...html.matchAll(/href=["']tel:([+\d\s().-]{7,20})["']/gi)].map((m) => m[1].trim()))].slice(0, 3);
  const raiz = dominio.replace(/^www\./, '');
  const emails = [
    ...new Set([...html.matchAll(/[a-z0-9._%+-]+@([a-z0-9.-]+\.[a-z]{2,})/gi)].filter((m) => m[1].toLowerCase().endsWith(raiz)).map((m) => m[0].toLowerCase())),
  ]
    // Só endereços genéricos da empresa; e-mails de pessoas não se recolhem.
    .filter((e) => /^(info|geral|contact|contacto|contactos|comercial|vendas|sales|hello|ola|admin|suporte|support|apoio)@/.test(e))
    .slice(0, 3);
  return {
    url,
    nome:
      meta(html, 'og:site_name') ??
      (titulo
        ? entidades(titulo)
            .split(/\s[|–—-]\s/)[0]
            .slice(0, 120) || null
        : null),
    descricao: meta(html, 'description') ?? meta(html, 'og:description'),
    lingua: /<html[^>]*\slang=["']([a-z-]{2,10})["']/i.exec(html)?.[1] ?? null,
    redes,
    telefones,
    emails,
  };
}
