import { describe, expect, it } from 'vitest';
import { perguntarAoKimi } from './agentes-ia';
import { agentePorId } from './agentes';
import { lerRelatorio } from './relatorio-agente';

describe('relatório do agente', () => {
  it('aceita o formato completo e converte números em texto', () => {
    const r = lerRelatorio({
      titulo: 'Logística é o setor com mais alvos',
      kpis: [
        { rotulo: 'Organizações', valor: 170, etiqueta: 'VERIFIED', fonte: 'CRM' },
        { rotulo: 'x', valor: 1, etiqueta: 'INVENTADO' },
      ],
      grafico: {
        titulo: 'Por setor',
        series: [
          { rotulo: 'Construção', valor: '74' },
          { rotulo: 'Logística', valor: 63 },
        ],
      },
      paises: { MZ: 170 },
      fontes: [{ titulo: 'CRM' }],
    });
    expect(r?.kpis[1]!.etiqueta).toBe('UNKNOWN');
    expect(r?.grafico?.series[0]!.valor).toBe(74);
    expect(r?.paises).toEqual({ MZ: 170 });
  });
  it('partes fora do formato caem sem partir o resto', () => {
    const r = lerRelatorio({ titulo: 'T', grafico: { titulo: 'g', series: [] }, tabela: 'não' });
    expect(r).toMatchObject({ titulo: 'T', kpis: [], fontes: [] });
    expect(r?.grafico).toBeUndefined();
    expect(lerRelatorio(null)).toBeNull();
  });
});

describe('Kimi com pesquisa na web', () => {
  it('devolve os argumentos do $web_search e lê a resposta final com relatório', async () => {
    const corpos: { messages: { role: string }[]; tools?: unknown }[] = [];
    const respostas = [
      {
        choices: [
          {
            finish_reason: 'tool_calls',
            message: {
              role: 'assistant',
              content: '',
              tool_calls: [{ id: 't1', type: 'builtin_function', function: { name: '$web_search', arguments: '{"q":"x"}' } }],
            },
          },
        ],
      },
      { choices: [{ finish_reason: 'stop', message: { content: 'Aqui está: {"resposta":"ok","propostas":[],"relatorio":{"titulo":"Conclusão"}}' } }] },
    ];
    const f = (async (_u: string, init: { body: string }) => {
      corpos.push(JSON.parse(init.body));
      return new Response(JSON.stringify(respostas.shift()), { status: 200 });
    }) as unknown as typeof fetch;
    const r = await perguntarAoKimi(
      { chave: 'k'.repeat(30), modelo: 'm', baseUrl: 'https://x', fetch: f, pesquisa: true },
      agentePorId('AG-01')!,
      'c',
      'pergunta',
    );
    expect(r).toMatchObject({ ok: true, resposta: 'ok', relatorio: { titulo: 'Conclusão' } });
    expect(corpos[0]!.tools).toBeDefined();
    expect(corpos[1]!.messages.at(-1)).toMatchObject({ role: 'tool', tool_call_id: 't1', content: '{"q":"x"}' });
  });
});
