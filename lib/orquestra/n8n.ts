import { log } from '@/lib/log/logger';
import type { workflowN8n } from './catalogo';

/**
 * ORQ-N8N-01 — Cliente da API pública do n8n (`/api/v1`). Só cria fluxos, e
 * sempre inactivos: activar é uma decisão humana, dentro do n8n. Sem
 * N8N_BASE_URL e N8N_API_KEY, a consola trabalha em modo simulado e entrega o
 * JSON para importar à mão.
 */

export type Workflow = ReturnType<typeof workflowN8n>;

export function n8nLigado(env: { N8N_BASE_URL?: string; N8N_API_KEY?: string }): boolean {
  return Boolean(env.N8N_BASE_URL && env.N8N_API_KEY);
}

export async function criarWorkflowN8n(
  o: { baseUrl: string; chave: string; fetch?: typeof fetch },
  wf: Workflow,
): Promise<{ ok: true; id: string; url: string } | { ok: false; erro: string }> {
  const f = o.fetch ?? fetch;
  const base = o.baseUrl.replace(/\/$/, '');
  try {
    const res = await f(`${base}/api/v1/workflows`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-n8n-api-key': o.chave,
        accept: 'application/json',
      },
      body: JSON.stringify(wf),
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    });
    if (res.status === 401 || res.status === 403) {
      await res.body?.cancel().catch(() => undefined);
      return { ok: false, erro: 'O n8n recusou a chave (N8N_API_KEY).' };
    }
    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      log.warn('orquestra.n8n', {
        outcome: 'failed',
        reason: `http_${res.status}`,
      });
      return {
        ok: false,
        erro: `O n8n não aceitou o fluxo (HTTP ${res.status}).`,
      };
    }
    const dados = (await res.json().catch(() => null)) as {
      id?: unknown;
    } | null;
    const id = typeof dados?.id === 'string' || typeof dados?.id === 'number' ? String(dados.id) : '';
    if (!id) return { ok: false, erro: 'O n8n respondeu sem o id do fluxo.' };
    return { ok: true, id, url: `${base}/workflow/${encodeURIComponent(id)}` };
  } catch (e) {
    const nome = (e as { name?: string } | null)?.name;
    log.warn('orquestra.n8n', {
      outcome: 'failed',
      reason: nome === 'TimeoutError' ? 'timeout' : 'rede',
    });
    return {
      ok: false,
      erro: 'Não foi possível falar com o n8n (rede ou tempo).',
    };
  }
}
