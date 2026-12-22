import { describe, expect, it } from 'vitest';
import { accoesConteudo, descreverImpactoConteudo, hrefConteudo, lerFeitoConteudo, mensagemConteudo } from './conteudos-gestao';

describe('CONTEUDOS-01', () => {
  it('só a administração elimina, e nunca anúncios', () => {
    expect(accoesConteudo('propostas', 'activos', 'admin')).toEqual(['arquivar', 'eliminar']);
    expect(accoesConteudo('news_artigos', 'arquivados', 'admin')).toEqual(['repor', 'eliminar']);
    expect(accoesConteudo('news_anuncios', 'activos', 'admin')).toEqual(['arquivar']);
    expect(accoesConteudo('propostas', 'arquivados', 'comercial')).toEqual(['repor']);
    expect(accoesConteudo('propostas', 'activos', 'leitor')).toEqual([]);
  });
  it('o endereço de cada vista', () => {
    expect(hrefConteudo('news_artigos', 'arquivados')).toBe('/admin/news?estado=arquivado');
    expect(hrefConteudo('propostas', 'arquivados')).toBe('/admin/propostas?vista=arquivados');
    expect(hrefConteudo('news_anuncios', 'activos')).toBe('/admin/news/publicidade');
  });
  it('diz o que sai do ar e o que não se elimina', () => {
    expect(descreverImpactoConteudo('news_anuncios', 'arquivar', { protegidos: 1, no_ar: 1 })).toEqual(['1 está no ar e sai do jornal.']);
    expect(descreverImpactoConteudo('propostas', 'eliminar', { protegidos: 2, no_ar: 0 })).toEqual(['2 não vão ser eliminadas: já foram enviadas.']);
    expect(descreverImpactoConteudo('news_artigos', 'eliminar', { protegidos: 1, no_ar: 1 })).toEqual(['1 não vai ser eliminado: já foi publicado.']);
    expect(descreverImpactoConteudo('news_artigos', 'repor', { protegidos: 1, no_ar: 0 })).toEqual([]);
  });
  it('concorda em género e número', () => {
    expect(mensagemConteudo('propostas', 'eliminar', 2, 1)).toBe('2 propostas eliminadas de vez. 1 proposta ficou: já foi enviada.');
    expect(mensagemConteudo('news_artigos', 'repor', 1, 0)).toBe('1 artigo reposto como rascunho.');
    expect(mensagemConteudo('news_anuncios', 'repor', 2, 0)).toBe('2 anúncios repostos, desligados.');
  });
  it('só lê confirmações conhecidas do URL', () => {
    expect(lerFeitoConteudo('propostas', 'arquivar.1.0')).toBe('1 proposta arquivada.');
    expect(lerFeitoConteudo('propostas', 'apagar.1.0')).toBeNull();
    expect(lerFeitoConteudo('propostas', '<b>.1.0')).toBeNull();
  });
});
