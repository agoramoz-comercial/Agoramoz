import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { log } from '@/lib/log/logger';
import { LIMITES_MEMORIA, type DecisaoMemoria, type EpisodioMemoria, type Memoria, type NotaMemoria } from './memoria';

/** Lê as três camadas com o cliente da sessão (RLS: só equipa). Uma camada que falha fica vazia. */
export async function carregarMemoria(sb: SupabaseClient, agente: string): Promise<Memoria> {
  const [n, d, e] = await Promise.all([
    sb
      .from('agentes_memoria')
      .select('id, agente, nota, criado_em')
      .in('agente', [agente, '*'])
      .is('arquivada_em', null)
      .order('criado_em', { ascending: false })
      .limit(LIMITES_MEMORIA.notas),
    sb
      .from('agentes_accoes')
      .select('titulo, estado, nota_decisao, decidido_em')
      .eq('agente', agente)
      .in('estado', ['aprovada', 'recusada'])
      .order('decidido_em', { ascending: false })
      .limit(LIMITES_MEMORIA.decisoes),
    sb
      .from('agentes_relatorios')
      .select('pergunta, resposta, criado_em')
      .eq('agente', agente)
      .order('criado_em', { ascending: false })
      .limit(LIMITES_MEMORIA.episodios),
  ]);
  for (const [camada, r] of [
    ['notas', n],
    ['decisoes', d],
    ['episodios', e],
  ] as const)
    if (r.error) log.warn('agentes.memoria', { outcome: 'failed', reason: `${camada}:${r.error.code ?? 'desconhecido'}` });
  return {
    notas: (n.data ?? []) as NotaMemoria[],
    decisoes: (d.data ?? []) as DecisaoMemoria[],
    episodios: (e.data ?? []) as EpisodioMemoria[],
  };
}
