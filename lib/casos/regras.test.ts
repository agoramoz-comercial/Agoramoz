import { describe, expect, it } from 'vitest';
import { caminhoDoLogo, lerUrl, paraOSite, slug, tipoDoLogo, type SectorComClientes } from './regras';

describe('casos/regras', () => {
  it('slug sem acentos nem símbolos', () => {
    expect(slug('Saúde e Farmácia')).toBe('saude-e-farmacia');
    expect(slug('  Energia, mineração & serviços ')).toBe('energia-mineracao-servicos');
  });

  it('logótipo só PNG/WebP até 1 MB', () => {
    expect(tipoDoLogo('a.PNG', 2000)).toBe('image/png');
    expect(tipoDoLogo('a.webp', 2000)).toBe('image/webp');
    expect(tipoDoLogo('a.svg', 2000)).toBeNull();
    expect(tipoDoLogo('a.jpg', 2000)).toBeNull();
    expect(tipoDoLogo('a.png', 2 * 1024 * 1024)).toBeNull();
    expect(tipoDoLogo('a.png', 0)).toBeNull();
  });

  it('caminho do logótipo fica dentro da pasta do sector', () => {
    expect(caminhoDoLogo('logistica', 'abc', 'Logo.PNG', 1)).toBe('logistica/abc-1.png');
  });

  it('ligação: vazio, https ou recusa', () => {
    expect(lerUrl('')).toBeNull();
    expect(lerUrl('https://exemplo.co.mz')).toBe('https://exemplo.co.mz/');
    expect(lerUrl('http://exemplo.co.mz')).toBe(false);
    expect(lerUrl('javascript:alert(1)')).toBe(false);
  });

  it('o site só mostra sectores visíveis e clientes visíveis com logótipo, por ordem', () => {
    const c = (id: string, ordem: number, logo: string | null, visivel = true) => ({
      id,
      sector_id: 's',
      nome: id,
      logo_path: logo,
      url: null,
      ordem,
      visivel,
      logo,
    });
    const s: SectorComClientes[] = [
      {
        id: 'b',
        nome_pt: 'B',
        nome_en: '',
        descricao_pt: '',
        descricao_en: '',
        ordem: 2,
        visivel: true,
        clientes: [c('x', 2, 'u'), c('y', 1, 'u'), c('z', 0, null), c('w', 0, 'u', false)],
      },
      { id: 'a', nome_pt: 'A', nome_en: '', descricao_pt: '', descricao_en: '', ordem: 1, visivel: true, clientes: [] },
      { id: 'h', nome_pt: 'H', nome_en: '', descricao_pt: '', descricao_en: '', ordem: 0, visivel: false, clientes: [] },
    ];
    const r = paraOSite(s);
    expect(r.map((x) => x.id)).toEqual(['a', 'b']);
    expect(r[1].clientes.map((x) => x.id)).toEqual(['y', 'x']);
  });
});
