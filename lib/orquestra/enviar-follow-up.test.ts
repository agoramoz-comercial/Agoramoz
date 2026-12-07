import { describe, expect, it } from 'vitest';
import { eChamada, prepararTexto } from './enviar-follow-up';

describe('prepararTexto', () => {
  it('troca {nome} pelo primeiro nome e {empresa} pela empresa', () => {
    const r = prepararTexto('Follow-up: Último contacto', 'Olá {nome}, um caso da {empresa}.', 'Ana Maria Silva', 'Exemplo Lda');
    expect(r.assunto).toBe('Último contacto');
    expect(r.corpo).toBe('Olá Ana, um caso da Exemplo Lda.');
  });

  it('usa a linha «Assunto:» do rascunho quando existe', () => {
    const r = prepararTexto('Follow-up: X', 'Assunto: Um caso útil\n\nOlá {nome}', 'Rui', '');
    expect(r.assunto).toBe('Um caso útil');
    expect(r.corpo).toBe('Olá Rui');
  });

  it('não deixa marcadores quando faltam dados', () => {
    const r = prepararTexto('Follow-up: X', '{nome} — {empresa} [Equipe Comercial]', '', '');
    expect(r.corpo).not.toMatch(/[{}[\]]/);
  });
});

describe('eChamada', () => {
  it('reconhece passos de chamada', () => {
    expect(eChamada('Follow-up: Chamada de qualificação', 'x')).toBe(true);
    expect(eChamada('Follow-up: Y', 'Ligar a {nome}')).toBe(true);
    expect(eChamada('Follow-up: Y', 'Olá {nome}')).toBe(false);
  });
});
