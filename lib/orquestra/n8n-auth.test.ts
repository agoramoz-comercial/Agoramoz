import { beforeEach, describe, expect, it, vi } from 'vitest';

const env: { N8N_WEBHOOK_SECRET?: string } = {};
vi.mock('@/lib/config/env', () => ({ serverEnv: () => env }));
const { recusaN8n } = await import('./n8n-auth');

const pedido = (h?: string) => new Request('https://x/api/orquestra/resumo', { headers: h ? { 'x-agoramoz-n8n': h } : {} });

describe('porta do n8n', () => {
  beforeEach(() => {
    env.N8N_WEBHOOK_SECRET = 'a'.repeat(40);
  });
  it('sem segredo configurado, a rota não existe', () => {
    delete env.N8N_WEBHOOK_SECRET;
    expect(recusaN8n(pedido('x'))?.status).toBe(404);
  });
  it('recusa sem cabeçalho ou com o segredo errado', () => {
    expect(recusaN8n(pedido())?.status).toBe(401);
    expect(recusaN8n(pedido('b'.repeat(40)))?.status).toBe(401);
    expect(recusaN8n(pedido('a'))?.status).toBe(401);
  });
  it('deixa passar com o segredo certo', () => {
    expect(recusaN8n(pedido('a'.repeat(40)))).toBeNull();
  });
});
