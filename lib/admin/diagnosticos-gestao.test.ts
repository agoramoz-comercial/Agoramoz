import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { accoesDaVista, ACCOES_DIAGNOSTICO, diasRestantes, lerFeito, MOTIVOS_CANCELAR } from './diagnosticos-gestao';

const SQL = readFileSync('supabase/migrations/0047_reciclagem_diagnosticos.sql', 'utf-8');

describe('RECICLA-DIAG-01', () => {
  it('só o admin apaga, recupera e elimina; a leitura não faz nada', () => {
    expect(accoesDaVista('activos', 'admin')).toEqual(['cancelar', 'apagar']);
    expect(accoesDaVista('activos', 'comercial')).toEqual(['cancelar']);
    expect(accoesDaVista('cancelados', 'comercial')).toEqual(['repor']);
    expect(accoesDaVista('reciclagem', 'admin')).toEqual(['recuperar', 'eliminar']);
    expect(accoesDaVista('reciclagem', 'comercial')).toEqual([]);
    expect(accoesDaVista('activos', 'leitura')).toEqual([]);
  });

  it('acções e motivos são os mesmos na base', () => {
    for (const a of ACCOES_DIAGNOSTICO) expect(SQL).toContain(`'${a}'`);
    const lista = Object.keys(MOTIVOS_CANCELAR).map((m) => `'${m}'`).join(', ');
    expect(SQL.split(lista).length - 1).toBe(2);
  });

  it('o que está na reciclagem sai da leitura pela própria política', () => {
    expect(SQL.match(/using \(public\.is_staff\(\) and apagado_em is null\)/g)).toHaveLength(2);
    expect(SQL).toMatch(/revoke all on function public\.listar_diagnosticos_apagados\(\) from public, anon/);
  });

  it('conta os dias que faltam sem passar de zero', () => {
    const agora = Date.parse('2026-12-31T12:00:00Z');
    expect(diasRestantes('2026-12-31T10:00:00Z', agora)).toBe(30);
    expect(diasRestantes('2026-12-21T10:00:00Z', agora)).toBe(20);
    expect(diasRestantes('2026-10-01T10:00:00Z', agora)).toBe(0);
  });

  it('a mensagem vem de números e acções conhecidas, nunca de texto do URL', () => {
    expect(lerFeito('cancelar.1.0.0')).toBe('1 diagnóstico cancelado.');
    expect(lerFeito('apagar.3.1.2')).toBe(
      '3 diagnósticos passaram para a reciclagem. Com 1 oportunidade do Pipeline. 2 oportunidades ficaram no Pipeline (ganhas, ou com proposta, factura ou encomenda).',
    );
    expect(lerFeito('xpto.1.0.0')).toBeNull();
    expect(lerFeito('<b>')).toBeNull();
    expect(lerFeito(undefined)).toBeNull();
  });
});
