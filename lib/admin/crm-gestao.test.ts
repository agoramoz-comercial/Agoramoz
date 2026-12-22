import { describe, expect, it } from 'vitest';
import { accoesCrm, descreverImpacto, hrefVista, lerFeitoCrm, lerVista, mensagemCrm } from './crm-gestao';

describe('RECICLA-CRM-01', () => {
  it('só a administração apaga, recupera e elimina', () => {
    expect(accoesCrm('activos', 'admin')).toEqual(['arquivar', 'apagar']);
    expect(accoesCrm('arquivados', 'admin')).toEqual(['repor', 'apagar']);
    expect(accoesCrm('reciclagem', 'admin')).toEqual(['recuperar', 'eliminar']);
    expect(accoesCrm('activos', 'comercial')).toEqual(['arquivar']);
    expect(accoesCrm('reciclagem', 'comercial')).toEqual([]);
    expect(accoesCrm('activos', 'leitor')).toEqual([]);
  });
  it('a reciclagem no URL só abre à administração', () => {
    expect(lerVista('reciclagem', 'comercial')).toBe('activos');
    expect(lerVista('reciclagem', 'admin')).toBe('reciclagem');
    expect(lerVista('xpto', 'admin')).toBe('activos');
  });
  it('o endereço de cada vista', () => {
    expect(hrefVista('deals', 'arquivados')).toBe('/admin/oportunidades?vista=arquivadas');
    expect(hrefVista('contacts', 'arquivados')).toBe('/admin/contactos?vista=arquivados');
    expect(hrefVista('organisations', 'activos')).toBe('/admin/organizacoes');
  });
  it('concorda em género e número', () => {
    expect(mensagemCrm('contacts', 'arquivar', 1, 0, 0)).toBe('1 contacto arquivado.');
    expect(mensagemCrm('organisations', 'repor', 2, 0, 0)).toBe('2 organizações repostas na lista.');
    expect(mensagemCrm('contacts', 'apagar', 2, 3, 1)).toBe(
      '2 contactos passaram para a reciclagem. Com 3 registos ligados (oportunidades e diagnósticos). 1 contacto ficou: tem negócio ganho, proposta, factura ou encomenda.',
    );
    expect(mensagemCrm('deals', 'apagar', 0, 0, 1)).toBe('1 oportunidade ficou: tem negócio ganho, proposta, factura ou encomenda.');
  });
  it('diz o que vai ser afectado', () => {
    expect(descreverImpacto('contacts', 'apagar', { protegidos: 1, pessoas: 0, oportunidades: 2, diagnosticos: 1 })).toEqual([
      'Leva também 2 oportunidades e 1 diagnóstico.',
      '1 não vai ser apagado: tem negócio ganho, proposta, factura ou encomenda.',
    ]);
    expect(descreverImpacto('organisations', 'eliminar', { protegidos: 0, pessoas: 3, oportunidades: 0, diagnosticos: 0 })).toEqual([
      'Ficam no CRM, sem organização: 3 pessoas.',
    ]);
    expect(descreverImpacto('deals', 'apagar', { protegidos: 0, pessoas: 0, oportunidades: 0, diagnosticos: 0 })).toEqual([]);
  });
  it('só lê confirmações conhecidas do URL', () => {
    expect(lerFeitoCrm('deals', 'eliminar.1.0.0')).toBe('1 oportunidade eliminada de vez.');
    expect(lerFeitoCrm('deals', 'fase')).toBeNull();
    expect(lerFeitoCrm('deals', 'xpto.1.0.0')).toBeNull();
    expect(lerFeitoCrm('deals', '<b>.1.0.0')).toBeNull();
  });
});
