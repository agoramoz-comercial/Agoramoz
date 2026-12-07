import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/seguranca/chaves-crm', () => ({ chavesCrm: () => null }));
const { contactosQueContem } = await import('./procura-cifrada');

const lista = [
  { id: '1', name: 'Ana Cossa', email: 'ana@empresa.co.mz', phone: '+258 84 123 4567' },
  { id: '2', name: 'João Tembe', email: 'jt@outra.mz', phone: null },
];

describe('procura nos contactos decifrados', () => {
  it('procura no nome e no e-mail, sem maiúsculas', () => {
    expect(contactosQueContem(lista, 'COSSA').map((c) => c.id)).toEqual(['1']);
    expect(contactosQueContem(lista, 'outra.mz').map((c) => c.id)).toEqual(['2']);
  });
  it('procura no telefone só pelos dígitos', () => {
    expect(contactosQueContem(lista, '84 1234').map((c) => c.id)).toEqual(['1']);
    expect(contactosQueContem(lista, '84').map((c) => c.id)).toEqual([]);
  });
});
