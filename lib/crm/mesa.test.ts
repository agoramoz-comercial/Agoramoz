import { describe, expect, it } from 'vitest';
import { calcularMesa } from './mesa';
import { filtrarPorPapel, rotaPermitida } from '@/lib/auth/ambito';
import type { OportunidadePipeline } from './pipeline';

const agora = new Date('2026-12-07T10:00:00Z');
const op = (id: string, stage: string, valor: number | null, ultima: string, prox: string | null = null): OportunidadePipeline => ({
  id,
  stage,
  tier: null,
  score: null,
  owner_id: 'u',
  next_action_at: prox,
  proxima_accao: null,
  fase_desde: null,
  valor,
  moeda: valor === null ? null : 'MZN',
  created_at: '2026-10-01T00:00:00Z',
  canal: 'directo',
  campanha: null,
  contacto: null,
  organizacao: null,
  ultima_actividade: ultima,
});

describe('mesa comercial', () => {
  it('pondera o pipeline por fase, encontra o que está parado e as propostas por seguir', () => {
    const m = calcularMesa(
      [
        op('a', 'novo', 100_000, '2026-12-06T00:00:00Z', '2026-12-09T09:00:00Z'),
        op('b', 'negociacao', 200_000, '2026-11-01T00:00:00Z', '2026-12-08T09:00:00Z'),
        op('c', 'proposta', null, '2026-12-05T00:00:00Z'),
        op('d', 'ganho', 50_000, '2026-11-20T00:00:00Z'),
        op('e', 'perdido', 10_000, '2026-11-20T00:00:00Z'),
      ],
      [
        { id: 'p1', projeto: 'X', cliente: 'Y', estado: 'enviada', moeda: 'MZN', total: 1, actualizada: '2026-12-01T00:00:00Z' },
        { id: 'p2', projeto: 'X', cliente: 'Y', estado: 'enviada', moeda: 'MZN', total: 1, actualizada: '2026-12-06T00:00:00Z' },
        { id: 'p3', projeto: 'X', cliente: 'Y', estado: 'aceite', moeda: 'MZN', total: 1, actualizada: '2026-12-01T00:00:00Z' },
      ],
      agora,
    );
    expect(m.abertas).toBe(3);
    expect(m.porMoeda).toEqual([{ moeda: 'MZN', aberto: 300_000, ponderado: 160_000 }]);
    expect(m.paradas.map((o) => o.id)).toEqual(['b']);
    expect(m.semValor).toBe(1);
    expect(m.proximas.map((o) => o.id)).toEqual(['b', 'a']);
    expect(m.taxaGanho).toBe(0.5);
    expect(m.propostas.aEsperar.map((p) => [p.id, p.dias])).toEqual([['p1', 6]]);
    expect(m.propostas.taxaAceite).toBe(1);
  });
});

describe('âmbito por papel', () => {
  it('a colaboradora comercial só vê CRM, propostas, reuniões, o início e a conta', () => {
    for (const r of ['/admin/inicio', '/admin/oportunidades/123', '/admin/propostas/ia', '/admin/agenda', '/admin/contactos', '/admin/conta'])
      expect(rotaPermitida('comercial', r), r).toBe(true);
    for (const r of ['/admin', '/admin/agentes', '/admin/painel', '/admin/equipa', '/admin/oportunidadesx', '/admin/site'])
      expect(rotaPermitida('comercial', r), r).toBe(false);
    expect(rotaPermitida('admin', '/admin/equipa')).toBe(true);
    const g = filtrarPorPapel('comercial', [
      { titulo: 'Hoje', entradas: [{ href: '/admin' }, { href: '/admin/agentes' }] },
      { titulo: 'Vender', entradas: [{ href: '/admin/oportunidades' }, { href: '/admin/facturacao' }] },
    ]);
    expect(g).toEqual([{ titulo: 'Vender', entradas: [{ href: '/admin/oportunidades' }] }]);
  });
});
