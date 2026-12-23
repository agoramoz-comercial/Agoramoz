import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hashDoConvite } from '@/lib/auth/convite';
import { montarConvite } from './equipa-email';
import { accoesPerfil, contarAdmins, situacaoDe, type Perfil } from './equipa-gestao';

const p = (x: Partial<Perfil>): Perfil => ({
  id: 'x',
  display_name: 'Pessoa',
  role: 'comercial',
  active: true,
  created_at: '2026-12-22T00:00:00Z',
  convite_em: null,
  removido_em: null,
  ...x,
});
const EU = { userId: 'eu', papel: 'admin' };

describe('equipa', () => {
  it('situação de cada pessoa', () => {
    expect(situacaoDe(p({}))).toBe('activo');
    expect(situacaoDe(p({ active: false }))).toBe('desactivado');
    expect(situacaoDe(p({ active: false, convite_em: 'd' }))).toBe('convidado');
    expect(situacaoDe(p({ active: false, removido_em: 'd' }))).toBe('removido');
  });
  it('ninguém se remove a si próprio, nem o último administrador, e só o admin gere', () => {
    expect(accoesPerfil(p({ id: 'eu', role: 'admin' }), EU, 2)).toEqual([]);
    expect(accoesPerfil(p({ role: 'admin' }), EU, 1)).toEqual([]);
    expect(accoesPerfil(p({ role: 'admin' }), EU, 2)).toEqual(['remover']);
    expect(accoesPerfil(p({}), { ...EU, papel: 'comercial' }, 2)).toEqual([]);
    expect(accoesPerfil(p({ active: false, convite_em: 'd' }), EU, 1)).toEqual(['cancelar']);
    expect(accoesPerfil(p({ active: false, removido_em: 'd' }), EU, 1)).toEqual(['repor']);
  });
  it('um convite por aceitar não conta como administrador', () => {
    expect(contarAdmins([p({ role: 'admin' }), p({ role: 'admin', active: false, convite_em: 'd' })])).toBe(1);
  });
  it('o e-mail escapa o nome e leva a ligação', () => {
    const m = montarConvite('<b>Ana</b>', 'comercial', 'https://a.test/admin/convite?c=1');
    expect(m.html).toContain('&lt;b&gt;Ana');
    expect(m.html).not.toContain('<b>Ana');
    expect(m.text).toContain('https://a.test/admin/convite?c=1');
    expect(m.text).toContain('Comercial');
  });
  it('só um código com a forma certa chega à base', () => {
    expect(hashDoConvite('x')).toBeNull();
    expect(hashDoConvite('a'.repeat(43))).toMatch(/^[0-9a-f]{64}$/);
  });
  it('as funções do convite e a tabela de códigos estão fechadas à API', () => {
    const sql = readFileSync('supabase/migrations/0050_gestao_loja_equipa.sql', 'utf-8');
    expect(sql).toContain('revoke all on public.equipa_convites from public, anon, authenticated;');
    for (const f of ['convite_valido', 'aceitar_convite'])
      expect(sql).toContain(`revoke all on function public.${f}(text) from public, anon, authenticated;`);
  });
});
