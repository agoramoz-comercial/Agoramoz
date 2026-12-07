import { describe, expect, it } from 'vitest';
import { dominioValido, lerSite } from './enriquecer';

describe('enriquecimento pelo site', () => {
  it('aceita só domínios públicos', () => {
    expect(dominioValido('empresa.co.mz')).toBe(true);
    for (const d of ['localhost', '10.0.0.1', 'x.internal', 'a..b', 'http://x.com', 'x.com:80', 'x.com/a']) expect(dominioValido(d)).toBe(false);
  });

  it('tira nome, descrição, redes, telefones e só e-mails genéricos', () => {
    const html = `<html lang="pt-MZ"><head><title>Empresa X | Logística</title>
      <meta name="description" content="Transporte &amp; armazéns em Maputo">
      </head><body><a href="https://www.linkedin.com/company/empresa-x/">in</a>
      <a href="tel:+258 84 123 4567">ligar</a> geral@empresa.co.mz joao.silva@empresa.co.mz outro@gmail.com</body></html>`;
    const r = lerSite(html, 'https://empresa.co.mz', 'empresa.co.mz');
    expect(r.nome).toBe('Empresa X');
    expect(r.descricao).toBe('Transporte & armazéns em Maputo');
    expect(r.lingua).toBe('pt-MZ');
    expect(r.redes).toEqual([{ rede: 'LinkedIn', url: 'https://www.linkedin.com/company/empresa-x/' }]);
    expect(r.telefones).toEqual(['+258 84 123 4567']);
    expect(r.emails).toEqual(['geral@empresa.co.mz']);
  });
});
