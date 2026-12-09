import { describe, expect, it } from 'vitest';
import { ROTAS_BILINGUES } from './rotas';
import { ROTAS_COM_INGLES } from './rotas-leves';
import { decidirIdioma, idiomaPreferido, idiomasDoNavegador } from './escolha-idioma';

const base = { caminho: '/', metodo: 'GET', userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/130' };

describe('idiomas do navegador', () => {
  it('ordena por q e pela ordem, sem repetidos', () => {
    expect(idiomasDoNavegador('en-GB,en;q=0.9,pt-PT;q=0.8')).toEqual(['en', 'pt']);
    expect(idiomasDoNavegador('fr;q=0.5, pt-BR')).toEqual(['pt', 'fr']);
    expect(idiomasDoNavegador('*, de;q=0')).toEqual([]);
    expect(idiomasDoNavegador(null)).toEqual([]);
  });
});

describe('idioma preferido', () => {
  it('o navegador vence o país', () => {
    expect(idiomaPreferido('en-US', 'MZ').idioma).toBe('en'); // estrangeiro em Maputo
    expect(idiomaPreferido('pt-PT', 'GB').idioma).toBe('pt'); // português em Londres
  });
  it('sem navegador, decide o país; sem nada, português', () => {
    expect(idiomaPreferido(null, 'ZA').idioma).toBe('en');
    expect(idiomaPreferido(null, 'AO').idioma).toBe('pt');
    expect(idiomaPreferido(null, null).idioma).toBe('pt');
  });
});

describe('decidir', () => {
  it('visitante de língua inglesa numa página com par vai para o inglês', () => {
    expect(decidirIdioma({ ...base, acceptLanguage: 'en-US,en;q=0.9' })).toMatchObject({ accao: 'redirigir', destino: '/en', automatico: true });
    expect(decidirIdioma({ ...base, caminho: '/solucoes', acceptLanguage: 'de-DE' })).toMatchObject({ destino: '/en/solucoes' });
  });
  it('a página inicial abre na língua do navegador quando existe (fr, es, de, ar)', () => {
    expect(decidirIdioma({ ...base, acceptLanguage: 'fr-FR,fr;q=0.9' })).toMatchObject({ destino: '/fr' });
    expect(decidirIdioma({ ...base, acceptLanguage: 'ar-AE' })).toMatchObject({ destino: '/ar' });
    expect(decidirIdioma({ ...base, acceptLanguage: 'zh-CN' })).toMatchObject({ destino: '/en' });
    expect(decidirIdioma({ ...base, caminho: '/de', acceptLanguage: 'en' }).motivo).toBe('ja-noutra-lingua');
  });
  it('português fica', () => {
    expect(decidirIdioma({ ...base, acceptLanguage: 'pt-MZ' }).accao).toBe('nada');
  });
  it('a escolha da pessoa manda sempre', () => {
    expect(decidirIdioma({ ...base, acceptLanguage: 'en', escolha: 'pt' }).accao).toBe('nada');
    expect(decidirIdioma({ ...base, acceptLanguage: 'pt', escolha: 'en' })).toMatchObject({ accao: 'redirigir', destino: '/en', automatico: false });
  });
  it('?lang= grava a escolha e limpa o URL', () => {
    expect(decidirIdioma({ ...base, caminho: '/en/solucoes', lang: 'pt' })).toMatchObject({ destino: '/en/solucoes', gravar: 'pt' });
    expect(decidirIdioma({ ...base, caminho: '/solucoes', lang: 'en' })).toMatchObject({ destino: '/en/solucoes', gravar: 'en' });
  });
  it('nunca mexe em robôs, prefetch, POST, inglês ou páginas sem par', () => {
    const en = { ...base, acceptLanguage: 'en' };
    expect(decidirIdioma({ ...en, userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1)' }).motivo).toBe('robo');
    expect(decidirIdioma({ ...en, prefetch: true }).motivo).toBe('prefetch');
    expect(decidirIdioma({ ...en, metodo: 'POST' }).motivo).toBe('metodo');
    expect(decidirIdioma({ ...en, caminho: '/en/news' }).motivo).toBe('ja-noutra-lingua');
    expect(decidirIdioma({ ...en, caminho: '/privacidade' }).motivo).toBe('sem-versao-inglesa');
  });
});

describe('lista leve do middleware', () => {
  it('é igual à lista oficial das rotas bilingues', () => {
    expect([...ROTAS_COM_INGLES].sort()).toEqual([...ROTAS_BILINGUES].sort());
  });
});
