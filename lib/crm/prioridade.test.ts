import { describe, expect, it } from 'vitest';
import type { OportunidadePipeline } from './pipeline';
import { followUpsDevidos, priorizar, pontuarLead } from './prioridade';

const agora = new Date('2026-12-07T12:00:00Z');
const diasAtras = (n: number) => new Date(agora.getTime() - n * 86_400_000).toISOString();
const op = (x: Partial<OportunidadePipeline>): OportunidadePipeline => ({
  id: 'd1',
  stage: 'novo',
  tier: null,
  score: null,
  owner_id: null,
  next_action_at: null,
  proxima_accao: null,
  fase_desde: null,
  valor: null,
  moeda: null,
  created_at: diasAtras(1),
  canal: 'directo',
  campanha: null,
  contacto: { id: 'c1', nome: 'Ana Cossa' },
  organizacao: { id: 'o1', nome: 'Empresa X' },
  ultima_actividade: null,
  ...x,
});

describe('pontuação de leads', () => {
  it('um lead A em negociação, activo e com proposta é quente', () => {
    const p = pontuarLead(
      op({ id: 'd1', tier: 'A', stage: 'negociacao', ultima_actividade: diasAtras(1), next_action_at: diasAtras(-2), valor: 1000 }),
      [{ id: 'p', projeto: 'x', cliente: 'x', estado: 'enviada', moeda: 'MZN', total: 1, actualizada: diasAtras(1), dealId: 'd1' }],
      agora,
    );
    expect(p.pontos).toBe(100);
    expect(p.nivel).toBe('quente');
    expect(p.motivos).toContain('+30 diagnóstico tier A');
  });

  it('um lead parado e sem próxima acção é frio, e explica porquê', () => {
    const p = pontuarLead(op({ tier: 'D', ultima_actividade: diasAtras(30) }), [], agora);
    expect(p.nivel).toBe('frio');
    expect(p.motivos).toEqual(expect.arrayContaining(['-15 parada há 30 dias', '-5 sem próxima acção']));
  });

  it('ordena do mais quente para o mais frio e ignora fechadas', () => {
    const r = priorizar([op({ id: 'a', tier: 'D' }), op({ id: 'b', tier: 'A' }), op({ id: 'c', stage: 'ganho', tier: 'A' })], [], agora);
    expect(r.map((x) => x.oportunidade.id)).toEqual(['b', 'a']);
  });
});

describe('sequências de follow-up', () => {
  it('dá o passo devido conforme os dias desde a última actividade', () => {
    const [f] = followUpsDevidos([op({ stage: 'proposta', ultima_actividade: diasAtras(8) })], agora);
    expect(f.passo.titulo).toBe('Oferecer uma chamada curta');
    expect(f.indice).toBe(1);
    expect(f.atraso).toBe(1);
    expect(f.mensagem).toContain('Ana');
  });

  it('não pede nada antes do primeiro passo nem em fases fechadas', () => {
    expect(followUpsDevidos([op({ stage: 'proposta', ultima_actividade: diasAtras(1) }), op({ stage: 'ganho' })], agora)).toEqual([]);
  });
});

describe('rascunhos sem nome', () => {
  it('não escreve «Olá olá» quando falta o nome do contacto', () => {
    const [f] = followUpsDevidos([op({ stage: 'novo', contacto: null, ultima_actividade: diasAtras(0) })], agora);
    expect(f.mensagem.startsWith('Olá, obrigado')).toBe(true);
  });
});
