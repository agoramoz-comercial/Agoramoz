import { describe, expect, it } from 'vitest';
import { limparRespostas, numero } from './modelo';
import { gerarRelatorio } from './relatorio';

describe('diagnóstico completo', () => {
  it('lê números escritos à moçambicana', () => {
    expect(numero('1 200 000')).toBe(1200000);
    expect(numero('1.200.000,50')).toBe(1200000.5);
    expect(numero('35%')).toBe(35);
    expect(numero('abc')).toBeNull();
  });

  it('só guarda campos conhecidos e válidos', () => {
    expect(limparRespostas({ receitaMes: ' 500 000 ', nota_vendas: '9', fase: 'Tracção', intruso: 'x', moeda: 'BTC' })).toEqual({
      receitaMes: '500 000',
      fase: 'Tracção',
    });
  });

  it('gera o relatório com gargalo, viabilidade, alarmes e plano', () => {
    const r = gerarRelatorio(
      {
        moeda: 'MZN',
        receitaMes: '500 000',
        margemBruta: '40',
        caixa: '300 000',
        queimaMes: '200 000',
        ticket: '25 000',
        fixosMes: '150 000',
        metaReceita: '1 500 000',
        fecho: '25',
        qualificacao: '40',
        horizonteDias: '90',
        capacidadeMes: '40',
        leadsMes: '100',
        nota_vendas: '2',
        nota_financas: '3',
        impostosAtraso: 'Sim',
        decisao1: 'Criar um processo de vendas com follow-up em 48 h',
        responsavel1: 'Director comercial',
      },
      'Empresa Teste',
      new Date('2026-12-15'),
    );
    expect(r.gargalo).toBe('Vendas');
    expect(r.conclusao).toMatch(/vendas \(2\/5\)/);
    expect(r.viabilidade?.veredicto).toBeDefined();
    expect(r.equilibrio?.length).toBeGreaterThan(0);
    expect(r.alarmes.some((a) => a.includes('60 dias'))).toBe(true);
    expect(r.alarmes.some((a) => a.includes('atraso'))).toBe(true);
    expect(r.plano[0]!.foco).toContain('follow-up');
    expect(r.indicadores.find((i) => i.rotulo.startsWith('Meses'))?.etiqueta).toBe('CALCULADO');
  });

  it('sem respostas não inventa: confiança baixa e lacunas listadas', () => {
    const r = gerarRelatorio({}, 'X');
    expect(r.confianca).toBe('BAIXA');
    expect(r.viabilidade).toBeNull();
    expect(r.gargalo).toBeNull();
    expect(r.lacunas.length).toBeGreaterThan(5);
  });
});
