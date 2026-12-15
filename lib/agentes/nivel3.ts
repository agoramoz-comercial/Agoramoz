import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { serverEnv } from '@/lib/config/env';
import { criarMotorNvidia } from '@/lib/propostas/ia/motor';
import { correrCiclo, SCHEMA_PLANO, type ResultadoCiclo } from './ciclo';
import { resumoMemoria, textoMemoria } from './memoria';
import { carregarMemoria } from './memoria-servidor';
import { ferramentaPorId } from './ferramentas';
import { indiceReferencias, lerSeccao, pacoteDe } from './pilotos';

/**
 * N3-01 — Ponto de entrada: se o agente é piloto de nível 3 e há um motor
 * JSON (NVIDIA ou Kimi), corre o ciclo planear → ferramentas → resultados.
 * Devolve null quando não se aplica: o chamador segue o caminho de sempre.
 */
export async function prepararNivel3(sb: SupabaseClient, papel: string, agenteId: string, pergunta: string, contexto: string): Promise<ResultadoCiclo | null> {
  const pacote = pacoteDe(agenteId);
  if (!pacote) return null;
  const env = serverEnv();
  const motor =
    env.AGENTES_ENGINE === 'nvidia' && env.NVIDIA_API_KEY
      ? criarMotorNvidia({ chave: env.NVIDIA_API_KEY, modelo: env.NVIDIA_MODEL, baseUrl: env.NVIDIA_BASE_URL, tempoMs: 60_000 })
      : env.KIMI_API_KEY
        ? criarMotorNvidia({ chave: env.KIMI_API_KEY, modelo: env.KIMI_MODEL, baseUrl: env.KIMI_BASE_URL, tempoMs: 60_000, kimi: true })
        : null;
  if (!motor) return null;
  const ctx = { sb, papel, pergunta };
  const ferramentas = pacote.ferramentas.map((id) => {
    const f = ferramentaPorId(id)!;
    return { id: f.id, descricao: f.descricao, argumentos: f.argumentos, esquema: f.esquema, correr: (a: never) => f.correr(ctx, a) };
  });
  // Fase B: a memória entra no planeamento e na resposta.
  const memoria = await carregarMemoria(sb, agenteId);
  const comMemoria = `${textoMemoria(memoria)}\n\n${contexto}`;
  const r = await correrCiclo(pacote, pergunta, comMemoria, {
    planear: (prompt) => motor({ tarefa: 'agente_plano', prompt, schema: SCHEMA_PLANO }),
    ferramentas,
    indice: indiceReferencias(pacote),
    lerSeccao: (id) => lerSeccao(pacote, id),
  });
  return {
    ...r,
    contexto: `${textoMemoria(memoria)}\n\n${r.contexto}`,
    passos: [{ ronda: 0, tipo: 'referencia', id: `memória (${resumoMemoria(memoria)})`, ok: true }, ...r.passos],
  };
}
