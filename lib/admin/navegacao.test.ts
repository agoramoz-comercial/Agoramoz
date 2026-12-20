import { describe, expect, it } from 'vitest';
import { destinoSeguro, gruposVisiveis } from './navegacao';

const tudo = { inqueritos: true, news: true, energia: true, direcao: true, admin: true };
const nada = { inqueritos: false, news: false, energia: false, direcao: false, admin: false };

describe('NAV-TAR-01 navegação por tarefa', () => {
  it('com tudo ligado, mostra os seis grupos pela ordem do trabalho', () => {
    expect(gruposVisiveis(tudo).map((g) => g.titulo)).toEqual(['Hoje', 'Vender', 'Publicar', 'Ensinar', 'Medir', 'Configurar']);
  });

  it('não perde nem ganha entradas: as 19 de antes, a Central de agentes, a Agenda e os Textos do site', () => {
    const hrefs = gruposVisiveis(tudo)
      .flatMap((g) => g.entradas.map((e) => e.href))
      .sort();
    expect(hrefs).toEqual(
      [
        '/admin/inicio',
        '/admin',
        '/admin/agentes',
        '/admin/guia',
        '/admin/operacoes',
        '/admin/skills',
        '/admin/painel',
        '/admin/aeos',
        '/admin/oportunidades',
        '/admin/diagnosticos',
        '/admin/diagnosticos-completos',
        '/admin/propostas',
        '/admin/agenda',
        '/admin/site',
        '/admin/casos',
        '/admin/facturacao',
        '/admin/loja',
        '/admin/contactos',
        '/admin/organizacoes',
        '/admin/trafego',
        '/admin/aquisicao',
        '/admin/inqueritos',
        '/admin/news',
        '/admin/linkedin',
        '/admin/cursos',
        '/admin/gabinete',
        '/admin/energia',
        '/admin/fila',
        '/admin/equipa',
        '/admin/auditoria',
      ].sort(),
    );
  });

  it('Vender junta o funil comercial pela ordem do trabalho', () => {
    const vender = gruposVisiveis(nada).find((g) => g.titulo === 'Vender')!;
    expect(vender.entradas.map((e) => e.texto)).toEqual(['Pipeline', 'Diagnósticos', 'Diagnósticos pagos', 'Propostas', 'Agenda', 'Facturação', 'Loja', 'Contactos', 'Organizações']);
  });

  it('sem módulos nem papel admin: Publicar só com o LinkedIn, nada de Configurar', () => {
    const grupos = gruposVisiveis(nada);
    expect(grupos.map((g) => g.titulo)).toEqual(['Hoje', 'Vender', 'Publicar', 'Ensinar', 'Medir']);
    const hrefs = grupos.flatMap((g) => g.entradas.map((e) => e.href));
    for (const h of [
      '/admin/inqueritos',
      '/admin/news',
      '/admin/site',
      '/admin/fila',
      '/admin/equipa',
      '/admin/auditoria',
      '/admin/gabinete',
      '/admin/energia',
    ])
      expect(hrefs).not.toContain(h);
  });

  it('as permissões não mudam: cada entrada restrita continua com a mesma regra', () => {
    const so = (p: Partial<typeof nada>) => gruposVisiveis({ ...nada, ...p }).flatMap((g) => g.entradas.map((e) => e.href));
    expect(so({ direcao: true })).toContain('/admin/gabinete');
    expect(so({ direcao: true })).not.toContain('/admin/energia');
    expect(so({ energia: true })).toContain('/admin/energia');
    expect(so({ admin: true })).toEqual(expect.arrayContaining(['/admin/fila', '/admin/equipa', '/admin/auditoria']));
    expect(so({ admin: true })).not.toContain('/admin/gabinete');
    expect(so({ news: true })).toContain('/admin/news');
    expect(so({ inqueritos: true })).toContain('/admin/inqueritos');
  });

  it('o trabalho abre pelo Hoje; o painel analítico e o mapa AEOS passam para Medir', () => {
    expect(gruposVisiveis(nada)[0]!.entradas.map((e) => e.href)).toEqual(['/admin/inicio', '/admin/guia', '/admin', '/admin/agentes', '/admin/operacoes']);
    expect(
      gruposVisiveis(nada)
        .find((g) => g.titulo === 'Medir')!
        .entradas.map((e) => e.href),
    ).toEqual(['/admin/painel', '/admin/trafego', '/admin/aquisicao', '/admin/aeos']);
  });

  it('não deixa passar a regra interna para o cliente', () => {
    for (const g of gruposVisiveis(tudo)) for (const e of g.entradas) expect(Object.keys(e).sort()).toEqual(['href', 'icone', 'texto']);
  });
});

describe('voltar à lista', () => {
  const lista = '/admin/oportunidades';
  it('aceita a própria lista com filtros', () => {
    expect(destinoSeguro('/admin/oportunidades?fase=proposta&pagina=2', lista)).toBe('/admin/oportunidades?fase=proposta&pagina=2');
  });
  it('recusa outra lista, outro sítio ou nada', () => {
    expect(destinoSeguro('/admin/contactos?q=a', lista)).toBe(lista);
    expect(destinoSeguro('https://mal.example/admin/oportunidades', lista)).toBe(lista);
    expect(destinoSeguro('//mal.example', lista)).toBe(lista);
    expect(destinoSeguro(null, lista)).toBe(lista);
  });
  it('recusa caracteres fora do esperado num URL de filtros', () => {
    expect(destinoSeguro('/admin/oportunidades?x="><script>', lista)).toBe(lista);
  });
});

describe('OMX-NAV Modo avançado', () => {
  it('só administradores têm a segunda aba', async () => {
    const { gruposOmega } = await import('./navegacao');
    expect(gruposOmega(false)).toEqual([]);
    expect(gruposOmega(true).map((g) => g.titulo)).toEqual(['Comando', 'Agentes', 'Sistema']);
  });

  it('o modo escolhe-se pela rota', async () => {
    const { emModoAvancado } = await import('./navegacao');
    const { gruposDoModo } = await import('@/components/admin/AdminNav');
    expect(emModoAvancado('/admin/omega/execucoes')).toBe(true);
    expect(emModoAvancado('/admin/omegax')).toBe(false);
    const op = [{ titulo: 'Hoje', entradas: [{ href: '/admin', texto: 'Hoje', icone: 'hoje' as const }] }];
    const om = [{ titulo: 'Comando', entradas: [{ href: '/admin/omega', texto: 'Visão geral', icone: 'omega' as const }] }];
    expect(gruposDoModo('/admin/omega', op, om)).toBe(om);
    expect(gruposDoModo('/admin/omega', op, [])).toBe(op);
    expect(gruposDoModo('/admin/casos', op, om)).toBe(op);
  });

  it('a rota omega fica fora do âmbito comercial', async () => {
    const { rotaPermitida } = await import('@/lib/auth/ambito');
    expect(rotaPermitida('comercial', '/admin/omega')).toBe(false);
  });
});
