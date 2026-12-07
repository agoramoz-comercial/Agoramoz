import 'server-only';
import { serverEnv } from '@/lib/config/env';
import type { AgenteZ } from './agentes';
import { criarMotorNvidia } from '@/lib/propostas/ia/motor';
import { ErroMotor } from '@/lib/cursos/motor';
import { lerRespostaAgente, mensagensAgente, perguntarAoKimi, type ResultadoAgente } from './agentes-ia';
import { perguntarAMesa, type Fonte } from './agentes-studio';

/**
 * AG-MOTOR-01 — Um só ponto para perguntar a um agente, venha de onde vier
 * (Mapa AEOS, Central, diagnóstico, notícia, curso, inquérito).
 * Motor: a NVIDIA com AGENTES_ENGINE=nvidia e NVIDIA_API_KEY; senão a Mesa
 * de especialistas quando AGENTES_STUDIO_URL e _CHAVE existem; senão o Kimi.
 * Se a NVIDIA ou a Mesa falharem e houver Kimi, responde o Kimi e avisa-se.
 */

export type Motor = 'nvidia' | 'mesa' | 'kimi';
export type ResultadoMotor =
  | (ResultadoAgente & { ok: true; fontes: Fonte[]; motor: Motor; aviso?: string })
  | { ok: false; erro: string };

export function motorDisponivel(env: {
  AGENTES_ENGINE?: string;
  NVIDIA_API_KEY?: string;
  AGENTES_STUDIO_URL?: string;
  AGENTES_STUDIO_CHAVE?: string;
  KIMI_API_KEY?: string;
}): Motor | null {
  if (env.AGENTES_ENGINE === 'nvidia' && env.NVIDIA_API_KEY) return 'nvidia';
  if (env.AGENTES_STUDIO_URL && env.AGENTES_STUDIO_CHAVE) return 'mesa';
  if (env.KIMI_API_KEY) return 'kimi';
  return null;
}

export async function perguntarMotor(agente: AgenteZ, contexto: string, pergunta: string): Promise<ResultadoMotor> {
  const env = serverEnv();
  const motor = motorDisponivel(env);
  if (!motor) return { ok: false, erro: 'Os agentes estão desligados (falta KIMI_API_KEY ou a Mesa de especialistas).' };
  const kimi = async (aviso?: string): Promise<ResultadoMotor> => {
    const base = { chave: env.KIMI_API_KEY!, modelo: env.KIMI_MODEL, baseUrl: env.KIMI_BASE_URL };
    // Primeiro com pesquisa na web; se falhar, a mesma pergunta sem pesquisa (só com o contexto).
    let r = await perguntarAoKimi({ ...base, pesquisa: true }, agente, contexto, pergunta);
    if (!r.ok) r = await perguntarAoKimi(base, agente, contexto, pergunta);
    return r.ok ? { ...r, fontes: [], motor: 'kimi', ...(aviso ? { aviso } : {}) } : r;
  };
  if (motor === 'kimi') return kimi();
  if (motor === 'nvidia') {
    const n = await perguntarANvidia({ chave: env.NVIDIA_API_KEY!, modelo: env.NVIDIA_MODEL, baseUrl: env.NVIDIA_BASE_URL }, agente, contexto, pergunta);
    if (n.ok) return { ...n, fontes: [], motor: 'nvidia' };
    if (env.KIMI_API_KEY) return kimi(`${n.erro} Respondeu o Kimi.`);
    return n;
  }
  const m = await perguntarAMesa({ url: env.AGENTES_STUDIO_URL!, chave: env.AGENTES_STUDIO_CHAVE! }, agente, contexto, pergunta);
  if (m.ok) return { ...m, motor: 'mesa' };
  if (env.KIMI_API_KEY) return kimi(`${m.erro} Respondeu o Kimi.`);
  return m;
}

const SCHEMA_AGENTE = {
  type: 'object',
  properties: {
    resposta: { type: 'string' },
    propostas: {
      type: 'array',
      maxItems: 3,
      items: { type: 'object', properties: { tipo: { type: 'string' }, titulo: { type: 'string' }, descricao: { type: 'string' } }, required: ['tipo', 'titulo', 'descricao'] },
    },
  },
  required: ['resposta', 'propostas'],
};

const MENSAGEM_NVIDIA: Readonly<Record<string, string>> = {
  recusado: 'A NVIDIA recusou a chave (NVIDIA_API_KEY).',
  limite: 'Limite de pedidos da NVIDIA atingido.',
  sem_saldo: 'A conta da NVIDIA está sem créditos.',
  timeout: 'A NVIDIA demorou demasiado a responder.',
  resposta_invalida: 'A NVIDIA respondeu sem JSON válido.',
};

/** O mesmo agente (as mesmas regras e o mesmo formato), pela API da NVIDIA. */
export async function perguntarANvidia(
  opcoes: { chave: string; modelo: string; baseUrl: string; fetch?: typeof fetch; dormir?: (ms: number) => Promise<void> },
  agente: AgenteZ,
  contexto: string,
  pergunta: string,
): Promise<ResultadoAgente> {
  const [sistema, utilizador] = mensagensAgente(agente, contexto, pergunta);
  const motor = criarMotorNvidia({ ...opcoes, tempoMs: 120_000 });
  try {
    const r = await motor({ tarefa: 'agente', prompt: `${sistema.content}\n\n${utilizador.content}`, schema: SCHEMA_AGENTE });
    return lerRespostaAgente(JSON.stringify(r));
  } catch (e) {
    const codigo = e instanceof ErroMotor ? e.codigo : 'indisponivel';
    return { ok: false, erro: MENSAGEM_NVIDIA[codigo] ?? 'A NVIDIA está indisponível neste momento.' };
  }
}
