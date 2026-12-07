import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto';

/**
 * Cifra dos dados pessoais dos contactos (nome, e-mail, telefone).
 *
 * - **AES-256-GCM**, com IV aleatório de 12 bytes e etiqueta de 16. Com 256
 *   bits, o algoritmo de Grover deixa 128 bits efectivos: resiste a
 *   computadores quânticos. Ver docs/SEGURANCA-POS-QUANTICA.md.
 * - A chave vem de `CRM_CIFRA_CHAVE` (32 bytes em base64), que só a Vercel
 *   tem. A base guarda só texto cifrado: uma fuga da base ou de uma cópia de
 *   segurança não revela quem são os contactos.
 * - O e-mail normalizado passa a `HMAC@domínio`. O HMAC deixa a base detectar
 *   duplicados sem ver o e-mail; o domínio fica em claro porque é o da empresa
 *   e liga o contacto à organização.
 * - Valores sem o prefixo passam como estão: a leitura funciona antes, durante
 *   e depois de cifrar os registos antigos.
 */

export const PREFIXO = 'agc1.';
const AAD = Buffer.from('agoramoz/contacts/v1', 'utf8');

export interface ChavesCifra {
  readonly cifra: Buffer;
  readonly indice: Buffer;
}

export function chavesDe(segredo: string | undefined): ChavesCifra | null {
  if (!segredo) return null;
  const base = Buffer.from(segredo, 'base64');
  if (base.length !== 32) throw new Error('CRM_CIFRA_CHAVE tem de ter 32 bytes em base64.');
  const derivar = (rotulo: string) => Buffer.from(hkdfSync('sha256', base, 'agoramoz', rotulo, 32));
  return { cifra: derivar('agoramoz/contacts/aes-256-gcm/v1'), indice: derivar('agoramoz/contacts/hmac-indice/v1') };
}

export function cifrado(valor: unknown): valor is string {
  return typeof valor === 'string' && valor.startsWith(PREFIXO);
}

export function cifrar(texto: string, chaves: ChavesCifra): string {
  if (cifrado(texto)) return texto;
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', chaves.cifra, iv);
  c.setAAD(AAD);
  const corpo = Buffer.concat([c.update(texto, 'utf8'), c.final()]);
  return PREFIXO + Buffer.concat([iv, corpo, c.getAuthTag()]).toString('base64url');
}

/** Texto cifrado → claro. Sem prefixo, devolve o valor. Adulterado ou com outra chave, lança. */
export function decifrar(valor: string, chaves: ChavesCifra): string {
  if (!cifrado(valor)) return valor;
  const bruto = Buffer.from(valor.slice(PREFIXO.length), 'base64url');
  if (bruto.length < 12 + 16) throw new Error('Texto cifrado truncado.');
  const d = createDecipheriv('aes-256-gcm', chaves.cifra, bruto.subarray(0, 12));
  d.setAAD(AAD);
  d.setAuthTag(bruto.subarray(bruto.length - 16));
  return Buffer.concat([d.update(bruto.subarray(12, bruto.length - 16)), d.final()]).toString('utf8');
}

/** `HMAC-SHA256(e-mail normalizado)@domínio`, em minúsculas: deduplica sem revelar o e-mail. */
export function indiceEmail(email: string, chaves: ChavesCifra): string {
  const normal = email.trim().toLowerCase();
  const dominio = normal.split('@')[1] ?? '';
  const h = createHmac('sha256', chaves.indice).update(normal, 'utf8').digest('hex').slice(0, 40);
  return `${h}@${dominio}`;
}

/** Percorre um JSON e decifra todas as strings com o prefixo. Uma que não abre fica «[ilegível]». */
export function decifrarProfundo<T>(valor: T, chaves: ChavesCifra): T {
  if (typeof valor === 'string') {
    if (!cifrado(valor)) return valor;
    try {
      return decifrar(valor, chaves) as T;
    } catch {
      return '[ilegível]' as T;
    }
  }
  if (Array.isArray(valor)) return valor.map((v) => decifrarProfundo(v, chaves)) as T;
  if (valor && typeof valor === 'object') {
    const fora: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(valor)) fora[k] = decifrarProfundo(v, chaves);
    return fora as T;
  }
  return valor;
}

/**
 * `fetch` para os clientes Supabase do servidor: decifra as respostas JSON
 * do PostgREST, para que nenhum ecrã veja texto cifrado.
 */
export function fetchQueDecifra(chaves: ChavesCifra | null, base: typeof fetch = fetch): typeof fetch {
  if (!chaves) return base;
  return async (entrada, init) => {
    const r = await base(entrada, init);
    const url = typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
    if (!url.includes('/rest/v1/') || !(r.headers.get('content-type') ?? '').includes('json')) return r;
    const texto = await r.text();
    if (!texto.includes(PREFIXO)) return new Response(texto, { status: r.status, statusText: r.statusText, headers: r.headers });
    const corpo = JSON.stringify(decifrarProfundo(JSON.parse(texto), chaves));
    const cabecalhos = new Headers(r.headers);
    cabecalhos.delete('content-length');
    cabecalhos.delete('content-encoding');
    return new Response(corpo, { status: r.status, statusText: r.statusText, headers: cabecalhos });
  };
}
