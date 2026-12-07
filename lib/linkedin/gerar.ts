import { z } from 'zod';
import { comRecuo429, MENSAGEM_429 } from '@/lib/ia/kimi-429';
import { log } from '@/lib/log/logger';
import { LIMITE_TEXTO, type Perfil } from './posts';

/**
 * LNK-02 — Rascunhos de publicações LinkedIn pelo Kimi. Escreve só a partir do
 * material dado (notícia, lei, curso, nota); não inventa números, clientes nem
 * resultados. O resultado é sempre um rascunho: uma pessoa aprova antes de sair.
 */

const respostaSchema = z.object({ rascunhos: z.array(z.string().trim().min(20).max(LIMITE_TEXTO)).min(1).max(3) });

export function mensagensLinkedin(perfil: Perfil, tema: string, material: string) {
  const voz =
    perfil === 'empresa'
      ? 'Escreves para a página da AGORAMOZ (consultoria em Moçambique): voz institucional, na primeira pessoa do plural.'
      : 'Escreves para o perfil pessoal de um profissional da AGORAMOZ: primeira pessoa do singular, voz humana, opinião fundamentada.';
  return [
    {
      role: 'system',
      content: [
        voz,
        'Português de Portugal, adaptado a Moçambique. Publicações de LinkedIn de 80 a 220 palavras: um gancho na primeira linha, parágrafos curtos, uma ideia útil, uma pergunta ou chamada no fim, até 3 hashtags.',
        'Usa SÓ o MATERIAL dado. Não inventes números, nomes, clientes, citações nem resultados; se o material não chega, escreve uma reflexão sem números.',
        'Sem emojis em excesso (no máximo 2). Sem promessas comerciais exageradas.',
        'Responde SÓ com JSON: {"rascunhos": [string, string]} — duas versões com ângulos diferentes.',
      ].join('\n'),
    },
    { role: 'user', content: `TEMA: ${tema}\n\nMATERIAL:\n${material || '(sem material — escreve uma reflexão sem números)'}` },
  ];
}

export function lerRascunhos(conteudo: unknown): { ok: true; rascunhos: string[] } | { ok: false; erro: string } {
  if (typeof conteudo !== 'string') return { ok: false, erro: 'O motor respondeu vazio.' };
  let bruto: unknown;
  try {
    bruto = JSON.parse(conteudo.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    return { ok: false, erro: 'O motor respondeu sem JSON válido.' };
  }
  const r = respostaSchema.safeParse(bruto);
  return r.success ? { ok: true, rascunhos: r.data.rascunhos } : { ok: false, erro: 'O motor respondeu fora do formato.' };
}

export async function gerarRascunhos(
  opcoes: { chave: string; modelo: string; baseUrl: string; fetch?: typeof fetch },
  perfil: Perfil,
  tema: string,
  material: string,
): Promise<{ ok: true; rascunhos: string[] } | { ok: false; erro: string }> {
  const f = opcoes.fetch ?? fetch;
  const corpo = JSON.stringify({
    model: opcoes.modelo,
    messages: mensagensLinkedin(perfil, tema, material),
    response_format: { type: 'json_object' },
    thinking: { type: 'disabled' },
    max_tokens: 2_500,
  });
  try {
    const feito = await comRecuo429(() =>
      f(`${opcoes.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${opcoes.chave}` },
        body: corpo,
        redirect: 'error',
        signal: AbortSignal.timeout(60_000),
        cache: 'no-store',
      }),
    );
    if ('sem' in feito) return { ok: false, erro: MENSAGEM_429[feito.sem] };
    if (!feito.res.ok) {
      await feito.res.body?.cancel().catch(() => undefined);
      log.warn('linkedin.gerar', { outcome: 'failed', reason: `http_${feito.res.status}` });
      return { ok: false, erro: 'O motor de IA está indisponível neste momento.' };
    }
    const dados = (await feito.res.json()) as { choices?: { message?: { content?: unknown } }[] };
    return lerRascunhos(dados.choices?.[0]?.message?.content);
  } catch {
    log.warn('linkedin.gerar', { outcome: 'failed', reason: 'rede' });
    return { ok: false, erro: 'O motor demorou demasiado ou a rede falhou. Tente de novo.' };
  }
}
