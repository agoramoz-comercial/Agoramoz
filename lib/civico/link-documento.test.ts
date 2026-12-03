
import { describe, expect, it } from 'vitest';
import { lerTokenDoDocumento, segredoDoCivico, tokenDoDocumento } from './link-documento';

const ENQ = 'e'.repeat(40);

describe('segredoDoCivico', () => {
  it('sem nenhuma chave: indefinido', () => {
    expect(segredoDoCivico({})).toBeUndefined();
  });
  it('CIVICO_LINK_SECRET tem prioridade', () => {
    expect(segredoDoCivico({ CIVICO_LINK_SECRET: 'c'.repeat(40), ENQUADRAMENTO_LINK_SECRET: ENQ })).toBe('c'.repeat(40));
  });
  it('só com a chave do enquadramento: deriva uma chave diferente e estável', () => {
    const s = segredoDoCivico({ ENQUADRAMENTO_LINK_SECRET: ENQ })!;
    expect(s).toBeTruthy();
    expect(s).not.toBe(ENQ);
    expect(segredoDoCivico({ ENQUADRAMENTO_LINK_SECRET: ENQ })).toBe(s);
    const t = tokenDoDocumento(s, { a: 1 })!;
    expect(lerTokenDoDocumento(s, t)).toMatchObject({ ok: true });
  });
  it('um token assinado com a chave do enquadramento em bruto é recusado', () => {
    const t = tokenDoDocumento(ENQ, { a: 1 })!;
    const s = segredoDoCivico({ ENQUADRAMENTO_LINK_SECRET: ENQ })!;
    expect(lerTokenDoDocumento(s, t)).toMatchObject({ ok: false });

  });
});
