import 'server-only';
import { dbAdmin } from '@/lib/db/client';
import { CASOS_BUCKET, type Cliente, type Sector, type SectorComClientes } from './regras';

/**
 * Lê sectores e clientes pelo cliente do servidor. Sem base de dados ou sem a
 * migração 0045, devolve lista vazia: a página mostra «em preparação».
 */
export async function lerCasos(): Promise<SectorComClientes[]> {
  const db = dbAdmin();
  if (!db) return [];
  const [s, c] = await Promise.all([
    db.from('casos_sectores').select('id, nome_pt, nome_en, descricao_pt, descricao_en, ordem, visivel').order('ordem'),
    db.from('casos_clientes').select('id, sector_id, nome, logo_path, url, ordem, visivel').order('ordem'),
  ]);
  if (s.error || c.error) return [];
  const clientes = (c.data ?? []) as Cliente[];
  const publico = (p: string | null) => (p ? db.storage.from(CASOS_BUCKET).getPublicUrl(p).data.publicUrl : null);
  return ((s.data ?? []) as Sector[]).map((sec) => ({
    ...sec,
    clientes: clientes.filter((x) => x.sector_id === sec.id).map((x) => ({ ...x, logo: publico(x.logo_path) })),
  }));
}
