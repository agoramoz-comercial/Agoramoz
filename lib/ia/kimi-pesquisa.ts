import { comRecuo429 } from '@/lib/ia/kimi-429';
import { log } from '@/lib/log/logger';

/**
 * FER-02 — Pesquisa na web pelo Kimi (ferramenta `$web_search`), separada do
 * motor que responde: devolve notas factuais com URL, que entram no contexto
 * de qualquer agente (NVIDIA, Mesa ou Kimi).
 */

export interface NotasWeb {
  readonly texto: string;
  readonly fontes: { titulo: string; url: string }[];
}

export function lerFontes(texto: string): { titulo: string; url: string }[] {
  const vistas = new Set<string>();
  const fontes: { titulo: string; url: string }[] = [];
  for (const m of texto.matchAll(/https:\/\/[^\s)\]>"'«»]+/g)) {
    const url = m[0].replace(/[.,;:]+$/, '');
    if (vistas.has(url) || fontes.length >= 15) continue;
    vistas.add(url);
    fontes.push({ titulo: new URL(url).hostname.replace(/^www\./, ''), url });
  }
  return fontes;
}

export async function pesquisarNaWeb(
  opcoes: { chave: string; modelo: string; baseUrl: string; fetch?: typeof fetch },
  pedido: string,
  contexto: string,
): Promise<NotasWeb | null> {
  const f = opcoes.fetch ?? fetch;
  const prazo = AbortSignal.timeout(90_000);
  const mensagens: unknown[] = [
    {
      role: 'system',
      content:
        'És o investigador da AGORAMOZ (Moçambique). Usa a ferramenta $web_search as vezes que precisares para responder ao PEDIDO. ' +
        'Devolve só NOTAS factuais em português, em tópicos curtos, cada uma com o URL completo da fonte (https://...). ' +
        'Não tires conclusões nem inventes; se não encontrares, diz o que não encontraste.',
    },
    { role: 'user', content: `PEDIDO:\n${pedido.slice(0, 1200)}\n\nCONTEXTO (para orientar a pesquisa):\n${contexto.slice(0, 3000)}` },
  ];
  try {
    for (let volta = 0; volta < 5; volta++) {
      const feito = await comRecuo429(() =>
        f(`${opcoes.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${opcoes.chave}` },
          body: JSON.stringify({
            model: opcoes.modelo,
            messages: mensagens,
            tools: [{ type: 'builtin_function', function: { name: '$web_search' } }],
            thinking: { type: 'disabled' },
            max_tokens: 2_500,
          }),
          redirect: 'error',
          signal: prazo,
          cache: 'no-store',
        }),
      );
      if ('sem' in feito || !feito.res.ok) {
        if (!('sem' in feito)) await feito.res.body?.cancel().catch(() => undefined);
        log.warn('agentes.pesquisa_web', { outcome: 'failed', reason: 'sem' in feito ? feito.sem : `http_${feito.res.status}` });
        return null;
      }
      type Chamada = { id: string; function?: { name?: string; arguments?: string } };
      const dados = (await feito.res.json()) as { choices?: { finish_reason?: string; message?: { content?: unknown; tool_calls?: Chamada[] } }[] };
      const escolha = dados.choices?.[0];
      const chamadas = escolha?.message?.tool_calls ?? [];
      if (escolha?.finish_reason === 'tool_calls' && chamadas.length) {
        mensagens.push(escolha.message);
        for (const c of chamadas)
          mensagens.push({ role: 'tool', tool_call_id: c.id, name: c.function?.name ?? '$web_search', content: c.function?.arguments ?? '{}' });
        continue;
      }
      const texto = typeof escolha?.message?.content === 'string' ? escolha.message.content.trim() : '';
      if (!texto) return null;
      log.info('agentes.pesquisa_web', { outcome: 'accepted', reason: `voltas_${volta}` });
      return { texto: texto.slice(0, 6000), fontes: lerFontes(texto) };
    }
    return null;
  } catch {
    log.warn('agentes.pesquisa_web', { outcome: 'failed', reason: 'rede' });
    return null;
  }
}
