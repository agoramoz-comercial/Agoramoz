/** Regras puras dos Casos (testáveis sem base de dados). */

export const CASOS_BUCKET = 'casos-logos';
export const LOGO_MAX_BYTES = 1024 * 1024;
const TIPOS: Record<string, string> = { png: 'image/png', webp: 'image/webp' };

export interface Sector {
  id: string;
  nome_pt: string;
  nome_en: string;
  descricao_pt: string;
  descricao_en: string;
  ordem: number;
  visivel: boolean;
}

export interface Cliente {
  id: string;
  sector_id: string;
  nome: string;
  logo_path: string | null;
  url: string | null;
  ordem: number;
  visivel: boolean;
}

export interface SectorComClientes extends Sector {
  clientes: (Cliente & { logo: string | null })[];
}

/** «Saúde e Farmácia» → «saude-e-farmacia». */
export function slug(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
}

/** Só PNG ou WebP (com transparência) até 1 MB. Devolve o tipo MIME ou null. */
export function tipoDoLogo(nome: string, bytes: number): string | null {
  const ext = nome.toLowerCase().split('.').pop() ?? '';
  if (!TIPOS[ext]) return null;
  if (!Number.isFinite(bytes) || bytes <= 0 || bytes > LOGO_MAX_BYTES) return null;
  return TIPOS[ext];
}

export function caminhoDoLogo(sector: string, cliente: string, nome: string, agora = Date.now()): string {
  const ext = nome.toLowerCase().split('.').pop();
  return `${sector}/${cliente}-${agora}.${ext}`;
}

/** Aceita vazio (sem ligação) ou https://…; tudo o resto é recusado. */
export function lerUrl(v: string): string | null | false {
  const s = v.trim();
  if (!s) return null;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' ? u.toString() : false;
  } catch {
    return false;
  }
}

/** O que o site mostra: sectores visíveis, por ordem, com clientes visíveis que tenham logótipo. */
export function paraOSite(sectores: SectorComClientes[]): SectorComClientes[] {
  return sectores
    .filter((s) => s.visivel)
    .sort((a, b) => a.ordem - b.ordem || a.nome_pt.localeCompare(b.nome_pt))
    .map((s) => ({ ...s, clientes: s.clientes.filter((c) => c.visivel && c.logo).sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome)) }));
}
