import { comRecuo429, MENSAGEM_429 } from '@/lib/ia/kimi-429';
import { log } from '@/lib/log/logger';
import { INSTRUCAO_RELATORIO, lerRelatorio, type Relatorio } from './relatorio-agente';
import {
  TIPOS_ACCAO,
  propostasValidas,
  respostaAgenteSchema,
  sistemaDe,
  type AgenteZ,
  type Proposta,
} from './agentes';

const NOME_SISTEMA = { ZABATAINA: 'ZABATAINA 3000', CODEFORGE: 'ZABATAINA CODEFORGE 3000', 'WIE-X': 'WIE-X v4.0' } as const;
/** Regra própria de cada sistema, tirada do respectivo documento. */
const REGRA_SISTEMA = {
  ZABATAINA: '',
  CODEFORGE:
    'CODEFORGE (§3, Módulo 20): distingue sempre o que está gerado, implementado, testado e verificado; nunca digas que algo funciona só porque o código existe.',
  'WIE-X':
    'WIE-X (Módulo 03): começa a resposta com a classificação do pedido — categoria A–F e complexidade L0–L4 — numa linha, ex.: «Categoria D · L1».',
} as const;

/**
 * Um agente ZABATAINA responde a uma pergunta sobre um item do Mapa AEOS,
 * pelo Kimi, só com o contexto de leitura que lhe passamos. Pode propor até
 * três acções; a classe (e por isso a aprovação) decide-se depois, no
 * servidor e na base, pelo tipo. Nunca se regista o corpo da resposta do
 * fornecedor, que pode trazer o pedido.
 */

export function mensagensAgente(agente: AgenteZ, contexto: string, pergunta: string) {
  const sistema = [
    `És o agente ${agente.id} — ${agente.papel} — do ${NOME_SISTEMA[sistemaDe(agente)]}, a trabalhar no AEOS da AGORAMOZ.`,
    `Objectivo: ${agente.objectivo}.${agente.modulos.length ? ` Módulos: ${agente.modulos.join(', ')}.` : ''}`,
    REGRA_SISTEMA[sistemaDe(agente)],
    `Proibido: ${agente.proibidas.join('; ')}.`,
    'Regras da constituição (§9, §10): usa o CONTEXTO dado (inclui os FACTOS DA CASA: serviços, CRM e equipa) e, quando tiveres a ferramenta de pesquisa,',
    'pesquisa na web e cita cada fonte com o URL. Não inventes números, nomes, fontes nem resultados;',
    'quando nem o contexto nem a pesquisa chegam, diz exactamente o que falta. Responde em português de Portugal, concreto.',
    'Podes propor no máximo 3 acções. Tipos permitidos: ' + TIPOS_ACCAO.join(', ') + '.',
    'Acções externas, financeiras, de publicação ou irreversíveis ficam à espera de aprovação humana: propõe, não executes.',
    'Responde SÓ com JSON: {"resposta": string, "propostas": [{"tipo": string, "titulo": string, "descricao": string}], "relatorio": {...}}.',
    INSTRUCAO_RELATORIO,
  ]
    .filter(Boolean)
    .join('\n');
  const texto = pergunta.replace(/<<<|>>>/g, '');
  return [
    { role: 'system' as const, content: sistema },
    { role: 'user' as const, content: `CONTEXTO (só leitura):\n${contexto}\n\nPERGUNTA:\n<<<\n${texto}\n>>>` },
  ];
}

export type ResultadoAgente =
  | { readonly ok: true; readonly resposta: string; readonly propostas: Proposta[]; readonly retiradas: number; readonly relatorio?: Relatorio | null }
  | { readonly ok: false; readonly erro: string };

export function lerRespostaAgente(conteudo: unknown): ResultadoAgente {
  if (typeof conteudo !== 'string' || !conteudo.trim()) return { ok: false, erro: 'O agente respondeu vazio.' };
  let bruto: unknown;
  try {
    const limpo = conteudo.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    // Com pesquisa na web não há modo JSON: o objecto pode vir depois de uma frase.
    bruto = JSON.parse(limpo.startsWith('{') ? limpo : limpo.slice(limpo.indexOf('{'), limpo.lastIndexOf('}') + 1));
  } catch {
    return { ok: false, erro: 'O agente respondeu sem JSON válido.' };
  }
  const r = respostaAgenteSchema.safeParse(bruto);
  if (!r.success) return { ok: false, erro: 'O agente respondeu fora do formato.' };
  const { propostas, retiradas } = propostasValidas(r.data.propostas);
  return { ok: true, resposta: r.data.resposta, propostas, retiradas, relatorio: lerRelatorio((bruto as { relatorio?: unknown }).relatorio) };
}

export async function perguntarAoKimi(
  opcoes: { chave: string; modelo: string; baseUrl: string; fetch?: typeof fetch; dormir?: (ms: number) => Promise<void>; pesquisa?: boolean },
  agente: AgenteZ,
  contexto: string,
  pergunta: string,
): Promise<ResultadoAgente> {
  const f = opcoes.fetch ?? fetch;
  const prazo = AbortSignal.timeout(opcoes.pesquisa ? 110_000 : 45_000);
  const mensagens: unknown[] = mensagensAgente(agente, contexto, pergunta);
  // Pesquisa na web do Kimi (ferramenta própria `$web_search`): o modelo pede, nós devolvemos
  // os argumentos tal como vieram e o Kimi faz a pesquisa do lado dele. No máximo 3 voltas.
  const ferramentas = opcoes.pesquisa ? { tools: [{ type: 'builtin_function', function: { name: '$web_search' } }] } : {};
  const pedir = () =>
    comRecuo429(
      () =>
        f(`${opcoes.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${opcoes.chave}` },
          body: JSON.stringify({
            model: opcoes.modelo,
            messages: mensagens,
            ...(opcoes.pesquisa ? {} : { response_format: { type: 'json_object' } }),
            ...ferramentas,
            thinking: { type: 'disabled' },
            max_tokens: 3_000,
          }),
          redirect: 'error',
          signal: prazo,
          cache: 'no-store',
        }),
      { ...(opcoes.dormir ? { dormir: opcoes.dormir } : {}) },
    );
  try {
    for (let volta = 0; ; volta++) {
      const feito = await pedir();
      if ('sem' in feito) return { ok: false, erro: MENSAGEM_429[feito.sem] };
      const res = feito.res;
      if (!res.ok) {
        await res.body?.cancel().catch(() => undefined);
        log.warn('aeos.agente', { outcome: 'failed', reason: `http_${res.status}` });
        return { ok: false, erro: 'O motor dos agentes está indisponível neste momento.' };
      }
      type Chamada = { id: string; function?: { name?: string; arguments?: string } };
      const dados = (await res.json()) as { choices?: { finish_reason?: string; message?: { content?: unknown; tool_calls?: Chamada[] } }[] };
      const escolha = dados.choices?.[0];
      const chamadas = escolha?.message?.tool_calls ?? [];
      if (escolha?.finish_reason === 'tool_calls' && chamadas.length && volta < 3) {
        mensagens.push(escolha.message);
        for (const c of chamadas) mensagens.push({ role: 'tool', tool_call_id: c.id, name: c.function?.name ?? '$web_search', content: c.function?.arguments ?? '{}' });
        continue;
      }
      return lerRespostaAgente(escolha?.message?.content);
    }
  } catch (e) {
    const nome = (e as { name?: string } | null)?.name;
    log.warn('aeos.agente', { outcome: 'failed', reason: nome === 'TimeoutError' || nome === 'AbortError' ? 'timeout' : 'rede' });
    return { ok: false, erro: 'O agente demorou demasiado ou a rede falhou. Tente de novo.' };
  }
}
