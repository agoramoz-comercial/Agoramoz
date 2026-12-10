import { describe, expect, it } from 'vitest';
import { assinaturaValida, assinar, devidos, diarioTemConteudo, ligacaoCancelar, montarLembrete, type Preferencia } from './lembretes';

const pref = (extra: Partial<Preferencia> = {}): Preferencia => ({
  owner_id: 'u1', lembrete_diario: false, lembrete_semanal: false, ultimo_diario: null, ultimo_semanal: null, ...extra,
});

describe('MATRIX-24 lembretes', () => {
  it('sem consentimento não envia nada', () => {
    expect(devidos(pref(), '2026-12-13')).toEqual([]);
  });
  it('diário uma vez por dia', () => {
    expect(devidos(pref({ lembrete_diario: true }), '2026-12-10')).toEqual(['diario']);
    expect(devidos(pref({ lembrete_diario: true, ultimo_diario: '2026-12-10' }), '2026-12-10')).toEqual([]);
  });
  it('semanal só ao domingo e uma vez por semana', () => {
    const p = pref({ lembrete_semanal: true });
    expect(devidos(p, '2026-12-12')).toEqual([]); // sábado
    expect(devidos(p, '2026-12-13')).toEqual(['semanal']); // domingo
    expect(devidos({ ...p, ultimo_semanal: '2026-12-13' }, '2026-12-13')).toEqual([]);
    expect(devidos({ ...p, ultimo_semanal: '2026-12-06' }, '2026-12-13')).toEqual(['semanal']);
  });
  it('assinatura do cancelamento: certa passa, adulterada ou de outro tipo falha', () => {
    const s = assinar('chave-secreta', 'u1', 'diario');
    expect(assinaturaValida('chave-secreta', 'u1', 'diario', s)).toBe(true);
    expect(assinaturaValida('chave-secreta', 'u2', 'diario', s)).toBe(false);
    expect(assinaturaValida('chave-secreta', 'u1', 'todos', s)).toBe(false);
    expect(assinaturaValida('outra', 'u1', 'diario', s)).toBe(false);
    expect(assinaturaValida('chave-secreta', 'u1', 'apagar', s)).toBe(false);
    expect(assinaturaValida('chave-secreta', 'u1', 'diario', 'x')).toBe(false);
    expect(ligacaoCancelar('https://a.b', 'k', 'u1', 'todos')).toMatch(/^https:\/\/a\.b\/matrix\/cancelar\?u=u1&t=todos&s=/);
  });
  it('texto escapa HTML e leva o link de cancelamento', () => {
    const m = montarLembrete('diario', 'pt', '<b>Ana</b>', { tarefas: [{ titulo: 'Pagar <renda>', atrasada: true }], habitos: 2 }, { painel: 'https://x/matrix/app', cancelar: 'https://x/c?s=1' });
    expect(m.html).not.toContain('<b>Ana</b>');
    expect(m.html).toContain('Pagar &lt;renda&gt; (atrasada)');
    expect(m.html).toContain('https://x/c?s=1');
    expect(m.text).toContain('https://x/matrix/app#hoje');
    const s = montarLembrete('semanal', 'en', 'Ana', { tarefas_feitas: 3, habitos_feitos: 4, habitos_meta: 7 }, { painel: 'p', cancelar: 'c' });
    expect(s.text).toContain('completed 3 task(s) and logged 4 of 7');
    expect(diarioTemConteudo({ tarefas: [], habitos: 0 })).toBe(false);
  });
});
