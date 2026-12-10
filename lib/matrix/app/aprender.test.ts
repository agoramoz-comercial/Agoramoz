import { describe, expect, it } from 'vitest';
import { diasSeguidos, minutosSemana, ritmoNecessario, sm2 } from './aprender';

const NOVO = { repeticoes: 0, intervalo: 0, facilidade: 250 };

describe('MATRIX-40 aprender', () => {
  it('SM-2: 1 dia, 6 dias, depois multiplica pela facilidade', () => {
    const a = sm2(NOVO, 4, '2026-12-10');
    expect(a).toEqual({ repeticoes: 1, intervalo: 1, facilidade: 250, proxima: '2026-12-11' });
    const b = sm2(a, 4, '2026-12-11');
    expect(b).toMatchObject({ repeticoes: 2, intervalo: 6, proxima: '2026-12-17' });
    const c = sm2(b, 5, '2026-12-17');
    expect(c.facilidade).toBe(260);
    expect(c.intervalo).toBe(16); // 6 × 2,6 = 15,6
  });
  it('SM-2: errar recomeça e baixa a facilidade, nunca abaixo de 1,3', () => {
    const r = sm2({ repeticoes: 5, intervalo: 40, facilidade: 140 }, 0, '2026-12-10');
    expect(r).toEqual({ repeticoes: 0, intervalo: 1, facilidade: 130, proxima: '2026-12-11' });
    expect(sm2(NOVO, 3, '2026-12-10').facilidade).toBe(236);
  });
  it('ritmo necessário até à data', () => {
    expect(ritmoNecessario({ total: 12, feito: 2, data_alvo: '2026-12-14' }, '2026-12-10')).toBe(2); // 10 em 5 dias
    expect(ritmoNecessario({ total: 12, feito: 2, data_alvo: '2026-12-01' }, '2026-12-10')).toBe(10);
    expect(ritmoNecessario({ total: 12, feito: 12, data_alvo: '2026-12-14' }, '2026-12-10')).toBeNull();
    expect(ritmoNecessario({ total: 12, feito: 0, data_alvo: null }, '2026-12-10')).toBeNull();
  });
  it('dias seguidos e minutos da semana', () => {
    expect(diasSeguidos(['2026-12-10', '2026-12-09', '2026-12-07'], '2026-12-10')).toBe(2);
    expect(diasSeguidos(['2026-12-09', '2026-12-08'], '2026-12-10')).toBe(2);
    expect(diasSeguidos(['2026-12-08'], '2026-12-10')).toBe(0);
    const m = minutosSemana([{ dia: '2026-12-10', minutos: 20 }, { dia: '2026-12-10', minutos: 10 }, { dia: '2026-12-01', minutos: 99 }], '2026-12-10');
    expect(m).toHaveLength(7);
    expect(m[6]).toEqual({ dia: '2026-12-10', minutos: 30 });
    expect(m.reduce((a, d) => a + d.minutos, 0)).toBe(30);
  });
});

import { esquemaMaterial, esquemaRevisaoCartao, esquemaSessao } from './aprender-validacao';

describe('MATRIX-41 validação da aprendizagem', () => {
  it('material: só https, total positivo', () => {
    const ok = { titulo: 'Livro', tipo: 'livro', fonte: '', url: '', unidade: 'capitulos', total: '12', data_alvo: '' };
    expect(esquemaMaterial.parse(ok)).toMatchObject({ total: 12, url: null, fonte: null, data_alvo: null });
    expect(esquemaMaterial.safeParse({ ...ok, url: 'javascript:alert(1)' }).success).toBe(false);
    expect(esquemaMaterial.safeParse({ ...ok, url: 'http://x.y' }).success).toBe(false);
    expect(esquemaMaterial.safeParse({ ...ok, total: '0' }).success).toBe(false);
  });
  it('sessão não pode ser vazia; nota da revisão só 0, 3, 4 ou 5', () => {
    const id = '80000000-0000-0000-0000-000000000001';
    expect(esquemaSessao.safeParse({ material_id: id, unidades: '0', minutos: '0' }).success).toBe(false);
    expect(esquemaSessao.parse({ material_id: id, unidades: '1', minutos: '' }).minutos).toBe(0);
    expect(esquemaRevisaoCartao.parse({ id, nota: '4' }).nota).toBe(4);
    expect(esquemaRevisaoCartao.safeParse({ id, nota: '2' }).success).toBe(false);
  });
});
