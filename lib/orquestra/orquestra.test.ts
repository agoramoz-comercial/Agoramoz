import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { agentePorId } from '@/lib/admin/agentes';
import { ErroMotor } from '@/lib/cursos/motor';
import { AUTOMACOES, precisaAprovacaoNoFluxo, workflowN8n } from './catalogo';
import { planearOrquestra } from './motor';
import { criarWorkflowN8n, n8nLigado } from './n8n';
import { montarPlano, porNivel, pedidoOrquestraSchema, MAX_SUBAGENTES } from './plano';

const pedido = pedidoOrquestraSchema.parse({
  objectivo: 'Fechar 3 contratos de consultoria até Março',
});
const lider = agentePorId('AG-01')!;
const sub = (id: string, agente: string, depende: string[] = [], automacao: string | null = null) => ({
  id,
  nome: `Tarefa ${id}`,
  agente,
  tarefa: 'Fazer uma coisa concreta',
  depende,
  automacao,
  entrega: 'Um documento',
});

describe('catálogo n8n', () => {
  it('todas as automações apontam para agentes que existem', () => {
    for (const a of AUTOMACOES) {
      expect(agentePorId(a.agente), a.id).toBeTruthy();
      for (const r of a.responsaveis) expect(agentePorId(r), `${a.id}:${r}`).toBeTruthy();
    }
    expect(new Set(AUTOMACOES.map((a) => a.id)).size).toBe(AUTOMACOES.length);
  });

  it('o que sai para fora tem um nó de aprovação humana antes da acção', () => {
    for (const a of AUTOMACOES) {
      const wf = workflowN8n(a, 'https://agoramoz.com');
      const nomes = wf.nodes.map((n) => n.name);
      expect(nomes[0]).toBe('Gatilho');
      expect(nomes.at(-1)).toBe('Acção');
      expect(nomes.includes('Aprovação humana')).toBe(precisaAprovacaoNoFluxo(a.classe));
      if (precisaAprovacaoNoFluxo(a.classe)) expect(Object.keys(wf.connections)).toContain('Aprovação humana');
      // Nenhum segredo no JSON: a chave vai numa credencial do n8n.
      expect(JSON.stringify(wf)).not.toMatch(/x-agoramoz-n8n"\s*:/);
      expect(JSON.stringify(wf)).toContain('https://agoramoz.com/api/orquestra/agente');
    }
  });
});

describe('plano de subagentes', () => {
  it('retira agentes inventados, dependências para a frente e automações fora do catálogo', () => {
    const p = montarPlano(
      {
        resumo: 'Plano',
        meta: '3 contratos',
        riscos: [],
        subagentes: [sub('a', 'AG-06'), sub('b', 'AG-99'), sub('c', 'AG-15', ['a', 'd'], 'proposta-seguimento'), sub('d', 'CF18', [], 'nao-existe')],
      },
      pedido,
      lider,
    );
    expect(p.subagentes.map((s) => s.id)).toEqual(['S1', 'S2', 'S3']);
    expect(p.subagentes[1]!.depende).toEqual(['S1']);
    expect(p.subagentes[1]!.nivel).toBe(1);
    expect(p.subagentes[1]!.aprovacao).toBe(true);
    expect(p.subagentes[2]!.automacao).toBeNull();
    expect(p.avisos.length).toBe(3);
    expect(porNivel(p.subagentes).map((c) => c.map((s) => s.id))).toEqual([['S1', 'S3'], ['S2']]);
  });

  it('limita o número de subagentes', () => {
    const muitos = Array.from({ length: MAX_SUBAGENTES + 2 }, (_, i) => sub(`x${i}`, 'AG-02'));
    const p = montarPlano({ resumo: 'r', meta: 'm', riscos: [], subagentes: muitos }, pedido, lider);
    expect(p.subagentes).toHaveLength(MAX_SUBAGENTES);
  });

  it('tenta de novo quando o formato falha e devolve as mensagens do motor', async () => {
    const motor = vi
      .fn()
      .mockResolvedValueOnce({ nada: true })
      .mockResolvedValueOnce({
        resumo: 'Plano',
        meta: 'Meta',
        riscos: [],
        subagentes: [sub('S1', 'AG-06')],
      });
    const r = await planearOrquestra({ objectivo: 'Aumentar as reuniões marcadas por semana' }, motor);
    expect(r.ok).toBe(true);
    expect(motor).toHaveBeenCalledTimes(2);
    const falha = await planearOrquestra({ objectivo: 'Aumentar as reuniões marcadas' }, vi.fn().mockRejectedValue(new ErroMotor('limite')));
    expect(falha).toEqual({
      ok: false,
      erro: expect.stringContaining('Limite'),
    });
    expect((await planearOrquestra({ objectivo: 'curto' }, motor)).ok).toBe(false);
  });
});

describe('cliente n8n', () => {
  it('só está ligado com URL e chave, e cria o fluxo pela API', async () => {
    expect(n8nLigado({})).toBe(false);
    expect(
      n8nLigado({
        N8N_BASE_URL: 'https://n8n.exemplo.com',
        N8N_API_KEY: 'x'.repeat(30),
      }),
    ).toBe(true);
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'abc' }), { status: 200 }));
    const wf = workflowN8n(AUTOMACOES[0]!, 'https://agoramoz.com');
    const r = await criarWorkflowN8n({ baseUrl: 'https://n8n.exemplo.com/', chave: 'k', fetch }, wf);
    expect(r).toEqual({
      ok: true,
      id: 'abc',
      url: 'https://n8n.exemplo.com/workflow/abc',
    });
    expect(fetch.mock.calls[0]![0]).toBe('https://n8n.exemplo.com/api/v1/workflows');
    expect(fetch.mock.calls[0]![1].headers['x-n8n-api-key']).toBe('k');
    const negado = await criarWorkflowN8n(
      {
        baseUrl: 'https://n8n.exemplo.com',
        chave: 'k',
        fetch: vi.fn().mockResolvedValue(new Response('', { status: 401 })),
      },
      wf,
    );
    expect(negado.ok).toBe(false);
  });
});
