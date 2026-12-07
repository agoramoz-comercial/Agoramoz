import { describe, expect, it, vi } from 'vitest';
import { TODOS_AGENTES, agentePorId } from './agentes';
import { motorDisponivel } from './agentes-motor';
import { idDaMesa, idNaMesa, lerRespostaMesa, perguntarAMesa } from './agentes-studio';

vi.mock('server-only', () => ({}));

const opcoes = { url: 'https://mesa.example/api/analise', chave: 'k'.repeat(24) };
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status });

describe('AG-MESA-01 — mapeamento dos códigos', () => {
  it('ZABATAINA AG-NN ↔ ZBNN, WIE-X WXNN ↔ WIENN, CODEFORGE igual, e volta', () => {
    expect(idNaMesa('AG-01')).toBe('ZB01');
    expect(idNaMesa('WX12')).toBe('WIE12');
    expect(idNaMesa('CF20')).toBe('CF20');
    expect(idNaMesa('XX01')).toBeNull();
    for (const a of TODOS_AGENTES) expect(idDaMesa(idNaMesa(a.id)!)).toBe(a.id);
  });
});

describe('AG-MESA-01 — cliente', () => {
  const ag = agentePorId('WX10')!;

  it('envia o código da Mesa, a chave no cabeçalho, e lê resposta, fontes https e propostas', async () => {
    const f = vi.fn(async () =>
      json({
        resposta: 'Ok.',
        fontes: [{ titulo: 'Doc', url: 'https://ex.org/a' }, { titulo: 'Mau', url: 'http://ex.org/b' }],
        propostas: [{ tipo: 'tarefa_interna', titulo: 'Rever perguntas', descricao: 'x' }],
      }),
    );
    const r = await perguntarAMesa({ ...opcoes, fetch: f as unknown as typeof fetch }, ag, 'ctx', 'pergunta');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(opcoes.url);
    expect(JSON.parse(String(init.body))).toEqual({ agente: 'WIE10', pergunta: 'pergunta', contexto: 'ctx' });
    expect((init.headers as Record<string, string>).authorization).toBe(`Bearer ${opcoes.chave}`);
    expect(r.ok && r.fontes).toEqual([{ titulo: 'Doc', url: 'https://ex.org/a' }]);
    expect(r.ok && r.propostas).toHaveLength(1);
  });

  it('401 diz que a chave foi recusada; 500 indisponível; formato errado é falha', async () => {
    const mk = (res: Response) => perguntarAMesa({ ...opcoes, fetch: (async () => res) as unknown as typeof fetch }, ag, '', 'p');
    expect(await mk(new Response('', { status: 401 }))).toEqual({ ok: false, erro: expect.stringMatching(/chave/) });
    expect(await mk(new Response('', { status: 500 }))).toEqual({ ok: false, erro: expect.stringMatching(/indisponível/) });
    expect(lerRespostaMesa({ texto: 'sem resposta' }).ok).toBe(false);
  });

  it('a rede ou o tempo esgotado viram erro controlado', async () => {
    const r = await perguntarAMesa({ ...opcoes, fetch: (async () => { throw Object.assign(new Error('t'), { name: 'TimeoutError' }); }) as unknown as typeof fetch }, ag, '', 'p');
    expect(r.ok).toBe(false);
  });
});

describe('AG-MOTOR-01 — escolha do motor', () => {
  it('Mesa só com URL e chave; senão Kimi; sem nada, desligado', () => {
    expect(motorDisponivel({ AGENTES_STUDIO_URL: 'https://m', AGENTES_STUDIO_CHAVE: 'c', KIMI_API_KEY: 'k' })).toBe('mesa');
    expect(motorDisponivel({ AGENTES_STUDIO_URL: 'https://m', KIMI_API_KEY: 'k' })).toBe('kimi');
    expect(motorDisponivel({})).toBeNull();
    expect(motorDisponivel({ AGENTES_ENGINE: 'nvidia', NVIDIA_API_KEY: 'n', AGENTES_STUDIO_URL: 'https://m', AGENTES_STUDIO_CHAVE: 'c', KIMI_API_KEY: 'k' })).toBe('nvidia');
    expect(motorDisponivel({ AGENTES_ENGINE: 'nvidia', KIMI_API_KEY: 'k' })).toBe('kimi');
  });
});
