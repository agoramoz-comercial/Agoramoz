import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { TipoCrm } from '@/lib/admin/crm-gestao';

export interface ApagadoCrm {
  readonly id: string;
  readonly nome: string;
  readonly detalhe: string | null;
  readonly apagado_em: string;
  readonly ligados: number;
}

/**
 * As contagens das vistas de gestão e o conteúdo da reciclagem (só admin).
 * `null` numa contagem quer dizer que não se conseguiu ler — nunca zero.
 */
export async function lerGestaoCrm(
  sb: SupabaseClient,
  tipo: TipoCrm,
  papel: string,
): Promise<{ activos: number | null; arquivados: number | null; apagados: ApagadoCrm[] | null }> {
  const contar = () => sb.from(tipo).select('id', { count: 'exact', head: true });
  const [a, b, c] = await Promise.all([
    contar().is('arquivado_em', null),
    contar().not('arquivado_em', 'is', null),
    papel === 'admin' ? sb.rpc('listar_crm_apagados', { p_tabela: tipo }) : null,
  ]);
  return {
    activos: a.error ? null : a.count,
    arquivados: b.error ? null : b.count,
    apagados: !c || c.error ? null : (c.data as ApagadoCrm[]),
  };
}
