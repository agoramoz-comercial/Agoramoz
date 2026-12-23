/** Onde vive a área dos diagnósticos pagos (a loja saiu do site em Dez. 2026). */
export const BASE_PAGOS = '/diagnostico/pagos';

/**
 * Página pública desligada a pedido da direcção (23/12/2026). Com `false`: as
 * páginas de venda levam ao diagnóstico gratuito, a oferta sai de /diagnostico e
 * do sitemap, e não se abrem compras novas. O agradecimento, os downloads e o
 * webhook continuam, para quem já pagou. Para voltar a ligar: `true` e publicar.
 */
export const PAGOS_LIGADOS: boolean = false;

export function caminhoPagos(idioma: 'pt' | 'en', resto = ''): string {
  return `${idioma === 'en' ? '/en' : ''}${BASE_PAGOS}${resto ? `/${resto}` : ''}`;
}
