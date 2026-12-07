import { describe, expect, it, vi } from 'vitest';
import { TODOS_AGENTES } from './agentes';
import { perguntarANvidia } from './agentes-motor';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/log/logger', () => ({ log: { info: () => {}, warn: () => {}, error: () => {} } }));

const base = { chave: 'nvapi-teste-com-mais-de-vinte', modelo: 'nvidia/nemotron-3.5-super-vl-120b-a12b', baseUrl: 'https://integrate.api.nvidia.com/v1', dormir: async () => {} };
const agente = TODOS_AGENTES[0]!;

describe('agentes pela NVIDIA', () => {
  it('manda as regras do agente e lê a resposta no formato de sempre', async () => {
    const f = vi.fn(async () => Response.json({ choices: [{ message: { content: '{"resposta":"Falta o volume mensal.","propostas":[]}' } }] }));
    const r = await perguntarANvidia({ ...base, fetch: f as unknown as typeof fetch }, agente, 'item X', 'O que falta?');
    expect(r).toMatchObject({ ok: true, resposta: 'Falta o volume mensal.', propostas: [] });
    const corpo = JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(JSON.stringify(corpo.messages)).toContain(agente.id);
    expect(JSON.stringify(corpo.messages)).toContain('O que falta?');
  });
  it('erro claro, sem o corpo da resposta', async () => {
    const f = (async () => new Response('segredo', { status: 401 })) as unknown as typeof fetch;
    const r = await perguntarANvidia({ ...base, fetch: f }, agente, 'x', 'y?');
    expect(r).toEqual({ ok: false, erro: 'A NVIDIA recusou a chave (NVIDIA_API_KEY).' });
  });
});
