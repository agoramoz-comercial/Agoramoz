import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Respostas } from './modelo';

export interface DiagnosticoCompleto {
  id: string;
  encomenda_id: string | null;
  deal_id: string | null;
  produto_id: string;
  empresa: string;
  estado: 'por_fazer' | 'em_curso' | 'concluido';
  respostas: Respostas;
  actualizado_em: string;
  concluido_em: string | null;
}

const COLUNAS = 'id, encomenda_id, deal_id, produto_id, empresa, estado, respostas, actualizado_em, concluido_em';

export async function listarDiagnosticos(sb: SupabaseClient): Promise<DiagnosticoCompleto[] | null> {
  const { data, error } = await sb.from('diagnosticos_completos').select(COLUNAS).order('actualizado_em', { ascending: false }).limit(200);
  return error ? null : ((data ?? []) as DiagnosticoCompleto[]);
}

export async function abrirDiagnostico(sb: SupabaseClient, id: string): Promise<DiagnosticoCompleto | null> {
  const { data } = await sb.from('diagnosticos_completos').select(COLUNAS).eq('id', id).maybeSingle();
  return (data as DiagnosticoCompleto | null) ?? null;
}
