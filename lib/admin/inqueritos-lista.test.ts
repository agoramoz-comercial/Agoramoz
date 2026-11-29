import { describe, expect, it } from 'vitest';
import { lerFiltro, lerPasso, organizar, type LinhaInquerito } from './inqueritos-lista';

const v = (published_at: string | null, retired_at: string | null = null) => ({ version: 1, published_at, retired_at });
const L: LinhaInquerito[] = [
  { id: '1', name: 'Satisfação clientes', active: true, updated_at: '', questionnaire_versions: [v('2026-01-01')] },
  { id: '2', name: 'Rascunho equipa', active: false, updated_at: '', questionnaire_versions: [v(null)] },
  { id: '3', name: 'Fecho anual', active: false, updated_at: '', questionnaire_versions: [v('2026-01-01')] },
];

describe('INQ-LISTA-01', () => {
  it('conta por estado e filtra por estado e nome', () => {
    const { contagem, filtradas } = organizar(L, 'todos', '');
    expect(contagem).toEqual({ todos: 3, rascunho: 1, aberto: 1, fechado: 1 });
    expect(filtradas).toHaveLength(3);
    expect(organizar(L, 'aberto', '').filtradas.map((l) => l.id)).toEqual(['1']);
    expect(organizar(L, 'todos', 'SATIS').filtradas.map((l) => l.id)).toEqual(['1']);
  });
  it('valores desconhecidos caem no seguro', () => {
    expect(lerFiltro('x')).toBe('todos');
    expect(lerPasso(undefined)).toBe('perguntas');
    expect(lerPasso(undefined, 'link')).toBe('partilha');
    expect(lerPasso('resumo')).toBe('resumo');
  });
});
