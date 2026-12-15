/** Onde vive a área dos diagnósticos pagos (a loja saiu do site em Dez. 2026). */
export const BASE_PAGOS = '/diagnostico/pagos';

export function caminhoPagos(idioma: 'pt' | 'en', resto = ''): string {
  return `${idioma === 'en' ? '/en' : ''}${BASE_PAGOS}${resto ? `/${resto}` : ''}`;
}
