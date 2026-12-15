import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { dbAdmin } from '@/lib/db/client';
import { resumirFinanceiro, type EncomendaFin, type PropostaFin, type ResumoFinanceiro } from './financeiro-regras';

/**
 * Departamento financeiro numa leitura: recebimentos PayPal (loja_encomendas,
 * só pelo cliente do servidor, porque a tabela não tem RLS para a sessão) e
 * propostas (pela sessão, com a RLS da equipa). Quem chama já confirmou que é
 * da equipa.
 */
export async function lerFinanceiro(sb: SupabaseClient): Promise<ResumoFinanceiro> {
  const db = dbAdmin();
  const [enc, prop] = await Promise.all([
    db
      ? db
          .from('loja_encomendas')
          .select('id, produto_id, valor_cents, moeda, estado, deal_id, created_at, paga_em')
          .order('created_at', { ascending: false })
          .limit(500)
      : Promise.resolve({ data: null, error: { code: 'sem-db' } }),
    sb.from('propostas').select('id, projeto, cliente, estado, moeda, total, deal_id, updated_at').order('updated_at', { ascending: false }).limit(300),
  ]);
  return resumirFinanceiro(
    enc.error ? null : ((enc.data ?? []) as EncomendaFin[]),
    prop.error
      ? null
      : ((prop.data ?? []) as Record<string, unknown>[]).map(
          (r): PropostaFin => ({
            id: String(r.id),
            projeto: String(r.projeto),
            cliente: String(r.cliente),
            estado: String(r.estado),
            moeda: String(r.moeda),
            total: Number(r.total),
            dealId: (r.deal_id as string | null) ?? null,
            actualizada: String(r.updated_at),
          }),
        ),
  );
}
