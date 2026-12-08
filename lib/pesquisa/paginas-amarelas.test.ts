import { describe, expect, it } from 'vitest';
import { lerFontes } from '@/lib/ia/kimi-pesquisa';
import { lerResultados, pedePaginasAmarelas, pesquisarPA, termosDaPergunta } from './paginas-amarelas';

const HTML =
  '<a aria-label="BFDA - Bernardo &amp; Filhos, Lda" title="x" href="/business-category/despachantes-aduaneiros/business-details/1818363-bfda-lda"><div></div></a>' +
  '<a aria-label="BFDA - Bernardo &amp; Filhos, Lda" title="x" href="/business-category/despachantes-aduaneiros/business-details/1818363-bfda-lda"></a>' +
  '<a aria-label="Moztech" href="/business-category/construcao-civil-empresas/business-details/1818127-moztech-construcoes-lda"></a>';

describe('Páginas Amarelas', () => {
  it('lê nome, categoria e ligação, sem repetidos', () => {
    const r = lerResultados(HTML, 'logistica');
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ id: '1818363', nome: 'BFDA - Bernardo & Filhos, Lda', categoria: 'despachantes aduaneiros' });
    expect(r[1]!.url).toBe('https://www.paginasamarelas.co.mz/business-category/construcao-civil-empresas/business-details/1818127-moztech-construcoes-lda');
  });
  it('reconhece o pedido e escolhe os termos', () => {
    expect(pedePaginasAmarelas('Podes fazer uma pesquisa na paginas amerelas')).toBe(true);
    expect(pedePaginasAmarelas('empresas de logística')).toBe(false);
    expect(pedePaginasAmarelas('pesquisa nas Páginas Amarelas')).toBe(true);
    expect(termosDaPergunta('empresas de logística e construção')).toEqual(['logistica', 'construcao']);
    expect(termosDaPergunta('quem faz fit?').length).toBe(8);
  });
  it('uma falha num termo não pára os outros', async () => {
    const f = (async (u: string) => (u.includes('energia') ? new Response('', { status: 500 }) : new Response(HTML))) as unknown as typeof fetch;
    const r = await pesquisarPA(['logistica', 'energia'], { fetch: f });
    expect(r.empresas).toHaveLength(2);
    expect(r.falhas).toEqual(['energia']);
  });
});

describe('notas da pesquisa web', () => {
  it('tira os URL https sem repetir', () => {
    expect(lerFontes('a https://www.ine.gov.mz/x. b https://www.ine.gov.mz/x c http://inseguro.com')).toEqual([
      { titulo: 'ine.gov.mz', url: 'https://www.ine.gov.mz/x' },
    ]);
  });
});
