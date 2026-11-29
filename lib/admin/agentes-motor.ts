import 'server-only';
import { serverEnv } from '@/lib/config/env';
import type { AgenteZ } from './agentes';
import { perguntarAoKimi, type ResultadoAgente } from './agentes-ia';
import { perguntarAMesa, type Fonte } from './agentes-studio';

/**
 * AG-MOTOR-01 — Um só ponto para perguntar a um agente, venha de onde vier
 * (Mapa AEOS, Central, diagnóstico, notícia, curso, inquérito).
 * Motor: a Mesa de especialistas quando AGENTES_STUDIO_URL e _CHAVE existem;
 * senão o Kimi. Se a Mesa falhar e houver Kimi, responde o Kimi e avisa-se.
 */

export type Motor = 'mesa' | 'kimi';
export type ResultadoMotor =
  | (ResultadoAgente & { ok: true; fontes: Fonte[]; motor: Motor; aviso?: string })
  | { ok: false; erro: string };

export function motorDisponivel(env: { AGENTES_STUDIO_URL?: string; AGENTES_STUDIO_CHAVE?: string; KIMI_API_KEY?: string }): Motor | null {
  if (env.AGENTES_STUDIO_URL && env.AGENTES_STUDIO_CHAVE) return 'mesa';
  if (env.KIMI_API_KEY) return 'kimi';
  return null;
}

export async function perguntarMotor(agente: AgenteZ, contexto: string, pergunta: string): Promise<ResultadoMotor> {
  const env = serverEnv();
  const motor = motorDisponivel(env);
  if (!motor) return { ok: false, erro: 'Os agentes estão desligados (falta KIMI_API_KEY ou a Mesa de especialistas).' };
  const kimi = async (aviso?: string): Promise<ResultadoMotor> => {
    const r = await perguntarAoKimi({ chave: env.KIMI_API_KEY!, modelo: env.KIMI_MODEL, baseUrl: env.KIMI_BASE_URL }, agente, contexto, pergunta);
    return r.ok ? { ...r, fontes: [], motor: 'kimi', ...(aviso ? { aviso } : {}) } : r;
  };
  if (motor === 'kimi') return kimi();
  const m = await perguntarAMesa({ url: env.AGENTES_STUDIO_URL!, chave: env.AGENTES_STUDIO_CHAVE! }, agente, contexto, pergunta);
  if (m.ok) return { ...m, motor: 'mesa' };
  if (env.KIMI_API_KEY) return kimi(`${m.erro} Respondeu o Kimi.`);
  return m;
}
