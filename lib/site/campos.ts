/**
 * Textos do site editáveis no painel (0026, `site_textos`). Só estes campos:
 * o resto do site continua no código. Cada valor vazio volta ao texto do
 * código, por isso o site nunca fica com buracos.
 */
export const LINGUAS_SITE = ['pt', 'en'] as const;
export type LinguaSite = (typeof LINGUAS_SITE)[number];

export const BLOCOS_SITE = {
  'inicio.hero': {
    titulo: 'Página inicial — topo',
    campos: {
      etiqueta: { rotulo: 'Etiqueta', max: 80 },
      titulo: { rotulo: 'Título', max: 140 },
      texto: { rotulo: 'Texto', max: 420, longo: true },
      cta: { rotulo: 'Botão principal', max: 40 },
      secundario: { rotulo: 'Botão secundário', max: 40 },
    },
  },
  'solucoes.cabecalho': {
    titulo: 'Soluções — cabeçalho',
    campos: {
      eyebrow: { rotulo: 'Etiqueta', max: 40 },
      titulo: { rotulo: 'Título', max: 160 },
      lead: { rotulo: 'Texto', max: 420, longo: true },
    },
  },
} as const;

export type ChaveSite = keyof typeof BLOCOS_SITE;
export const CHAVES_SITE = Object.keys(BLOCOS_SITE) as ChaveSite[];
export type ValorSite = Record<string, string>;

/** Fica só com campos conhecidos, texto simples, cortado ao máximo; vazios saem. */
export function limparValor(chave: ChaveSite, bruto: unknown): ValorSite {
  const campos = BLOCOS_SITE[chave].campos as Record<string, { max: number }>;
  const fora: ValorSite = {};
  if (!bruto || typeof bruto !== 'object') return fora;
  for (const [k, def] of Object.entries(campos)) {
    const v = (bruto as Record<string, unknown>)[k];
    if (typeof v !== 'string') continue;
    const t = v.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, def.max);
    if (t) fora[k] = t;
  }
  return fora;
}
