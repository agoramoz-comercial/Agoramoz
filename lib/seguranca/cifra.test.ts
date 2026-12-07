import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { chavesDe, cifrar, decifrar, decifrarProfundo, fetchQueDecifra, indiceEmail, PREFIXO } from './cifra';

const chaves = chavesDe(randomBytes(32).toString('base64'))!;

describe('cifra AES-256-GCM dos contactos', () => {
  it('cifra e decifra, com IV diferente de cada vez', () => {
    const a = cifrar('Maria Cossa', chaves);
    expect(a.startsWith(PREFIXO)).toBe(true);
    expect(a).not.toContain('Maria');
    expect(cifrar('Maria Cossa', chaves)).not.toBe(a);
    expect(decifrar(a, chaves)).toBe('Maria Cossa');
  });

  it('não cifra duas vezes e deixa passar texto em claro', () => {
    const a = cifrar('x', chaves);
    expect(cifrar(a, chaves)).toBe(a);
    expect(decifrar('em claro', chaves)).toBe('em claro');
  });

  it('recusa texto adulterado e outra chave', () => {
    const a = cifrar('+258 84 000 0000', chaves);
    const adulterado = a.slice(0, -2) + (a.endsWith('A') ? 'BB' : 'AA');
    expect(() => decifrar(adulterado, chaves)).toThrow();
    expect(() => decifrar(a, chavesDe(randomBytes(32).toString('base64'))!)).toThrow();
  });

  it('exige uma chave de 32 bytes', () => {
    expect(chavesDe(undefined)).toBeNull();
    expect(() => chavesDe(randomBytes(16).toString('base64'))).toThrow();
  });

  it('o índice do e-mail é estável, em minúsculas, e esconde o endereço', () => {
    const i = indiceEmail(' Ana@Empresa.co.mz ', chaves);
    expect(i).toBe(indiceEmail('ana@empresa.co.mz', chaves));
    expect(i).toMatch(/^[0-9a-f]{40}@empresa\.co\.mz$/);
    expect(i).not.toContain('ana');
  });

  it('decifra em profundidade e marca o que não abre', () => {
    const outra = chavesDe(randomBytes(32).toString('base64'))!;
    const r = decifrarProfundo({ a: [{ name: cifrar('Ana', chaves) }], b: cifrar('x', outra), n: 1 }, chaves);
    expect(r).toEqual({ a: [{ name: 'Ana' }], b: '[ilegível]', n: 1 });
  });

  it('o fetch decifra as respostas do PostgREST', async () => {
    const corpo = JSON.stringify([{ name: cifrar('Ana', chaves) }]);
    const base = (async () => new Response(corpo, { headers: { 'content-type': 'application/json' } })) as typeof fetch;
    const r = await fetchQueDecifra(chaves, base)('https://x.supabase.co/rest/v1/contacts');
    expect(await r.json()).toEqual([{ name: 'Ana' }]);
  });
});
