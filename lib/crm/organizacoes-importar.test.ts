import { describe, expect, it } from 'vitest';
import { dominioDe, lerCsvOrganizacoes, organizacaoNova } from './organizacoes-importar';

describe('lerCsvOrganizacoes', () => {
  it('lê organização, decisor e influenciador da mesma linha', () => {
    const csv =
      'empresa;website;colaboradores;decisor;cargo decisor;influenciador;fonte;data da fonte\n' +
      'Exemplo Lda;exemplo.co.mz;1 200;Ana Cossa;Directora;Rui Mussa;https://fonte.example;2026-12-01\n';
    const r = lerCsvOrganizacoes(csv);
    expect(r.erros).toEqual([]);
    expect(r.validos[0].organizacao.website).toBe('https://exemplo.co.mz');
    expect(r.validos[0].organizacao.colaboradores).toBe(1200);
    expect(r.validos[0].pessoas.map((p) => p.papel)).toEqual(['decisor', 'influenciador']);
    expect(r.validos[0].pessoas[0].fonte).toBe('https://fonte.example');
  });

  it('exige a coluna nome e recusa repetidos', () => {
    expect(lerCsvOrganizacoes('website\nx.com').erros[0].linha).toBe(1);
    const r = lerCsvOrganizacoes('nome\nA\na\n');
    expect(r.validos).toHaveLength(1);
    expect(r.erros[0].motivo).toMatch(/repetida/);
  });

  it('valida campos', () => {
    expect(organizacaoNova.safeParse({ nome: 'X', colaboradores: '0' }).success).toBe(false);
    expect(organizacaoNova.safeParse({ nome: 'X', fonte_data: '01/12/2026' }).success).toBe(false);
    expect(organizacaoNova.parse({ nome: 'X' }).pais).toBe('mz');
  });

  it('tira o domínio do website', () => {
    expect(dominioDe('https://www.Exemplo.co.mz/x')).toBe('exemplo.co.mz');
    expect(dominioDe(undefined)).toBeUndefined();
  });
});
