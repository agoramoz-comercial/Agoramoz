import { describe, expect, it } from 'vitest';
import { prefill } from './CalendarioCal';

describe('prefill do calendário', () => {
  it('passa o ref válido como metadata[ref]', () => {
    expect(prefill(`#ref=${'A'.repeat(32)}`)).toEqual({ 'metadata[ref]': 'A'.repeat(32) });
  });
  it('recusa ref com forma errada e junta nome/e-mail', () => {
    expect(prefill('#ref=curto&name=Ana&email=ana%40ex.co')).toEqual({ name: 'Ana', email: 'ana@ex.co' });
  });
});
