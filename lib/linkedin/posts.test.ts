import { describe, expect, it } from 'vitest';
import { lerRascunhos, mensagensLinkedin } from './gerar';
import { podeAprovar, podeEditar, postNovo, prontoParaPublicar } from './posts';

const EU = 'a';
const OUTRO = 'b';

describe('LinkedIn: quem aprova', () => {
  it('perfil pessoal: só o dono, nem o admin', () => {
    const p = { perfil: 'pessoal', autor_id: EU, estado: 'rascunho' } as const;
    expect(podeAprovar(p, EU, 'comercial')).toBe(true);
    expect(podeAprovar(p, OUTRO, 'admin')).toBe(false);
    expect(podeEditar(p, OUTRO, 'admin')).toBe(false);
  });
  it('página da empresa: só o admin aprova; o autor comercial edita', () => {
    const p = { perfil: 'empresa', autor_id: EU, estado: 'rascunho' } as const;
    expect(podeAprovar(p, EU, 'comercial')).toBe(false);
    expect(podeAprovar(p, OUTRO, 'admin')).toBe(true);
    expect(podeEditar(p, EU, 'comercial')).toBe(true);
  });
  it('publicado não se edita nem se volta a aprovar', () => {
    const p = { perfil: 'pessoal', autor_id: EU, estado: 'publicado' } as const;
    expect(podeEditar(p, EU, 'admin')).toBe(false);
    expect(podeAprovar(p, EU, 'admin')).toBe(false);
  });
});

describe('LinkedIn: fila e formulário', () => {
  it('só aprovados com a hora passada', () => {
    const agora = new Date('2026-12-07T10:00:00Z');
    expect(prontoParaPublicar({ estado: 'aprovado', agendado_para: null }, agora)).toBe(true);
    expect(prontoParaPublicar({ estado: 'aprovado', agendado_para: '2026-12-07T11:00:00Z' }, agora)).toBe(false);
    expect(prontoParaPublicar({ estado: 'rascunho', agendado_para: null }, agora)).toBe(false);
  });
  it('hora de Maputo para UTC e data inválida recusada', () => {
    expect(postNovo.parse({ perfil: 'pessoal', texto: 'Olá', agendado: '2026-12-08T09:00', fonte: '' }).agendado).toBe('2026-12-08T07:00:00.000Z');
    expect(postNovo.safeParse({ perfil: 'pessoal', texto: 'Olá', agendado: 'amanhã', fonte: '' }).success).toBe(false);
    expect(postNovo.safeParse({ perfil: 'pessoal', texto: 'x'.repeat(3001), agendado: '', fonte: '' }).success).toBe(false);
  });
});

describe('LinkedIn: IA', () => {
  it('a voz muda com o perfil e o material segue no pedido', () => {
    expect(mensagensLinkedin('empresa', 't', 'm')[0]!.content).toContain('página da AGORAMOZ');
    expect(mensagensLinkedin('pessoal', 't', 'MATERIAL-X')[1]!.content).toContain('MATERIAL-X');
  });
  it('lê o JSON e recusa o resto', () => {
    expect(lerRascunhos(JSON.stringify({ rascunhos: ['Um texto com mais de vinte letras.'] }))).toEqual({
      ok: true,
      rascunhos: ['Um texto com mais de vinte letras.'],
    });
    expect(lerRascunhos('não é json').ok).toBe(false);
    expect(lerRascunhos(JSON.stringify({ rascunhos: [] })).ok).toBe(false);
  });
});
