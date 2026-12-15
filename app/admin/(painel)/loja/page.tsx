import Link from 'next/link';
import { AdminHeading } from '@/components/admin/primitives';
import { produto, precoUsd } from '@/content/loja/catalogo';
import { requireStaff } from '@/lib/auth/session';
import { dbAdmin } from '@/lib/db/client';

export const metadata = { title: 'Loja' };

interface Linha {
  id: string;
  produto_id: string;
  valor_cents: number;
  estado: string;
  idioma: string;
  contact_id: string | null;
  deal_id: string | null;
  downloads: number;
  created_at: string;
  paga_em: string | null;
}

const ESTADO: Record<string, string> = {
  criada: 'Por pagar',
  paga: 'Paga',
  reembolsada: 'Reembolsada',
  recusada: 'Recusada',
  cancelada: 'Cancelada',
};

/**
 * Encomendas da Skills Store. A tabela não tem políticas RLS para a sessão:
 * lê-se pelo cliente do servidor, só depois de confirmar que é da equipa.
 * Cada venda paga já está no CRM (contacto + oportunidade «ganho»).
 */
export default async function LojaAdminPage() {
  await requireStaff();
  const db = dbAdmin();
  const { data, error } = db
    ? await db
        .from('loja_encomendas')
        .select('id, produto_id, valor_cents, estado, idioma, contact_id, deal_id, downloads, created_at, paga_em')
        .order('created_at', { ascending: false })
        .limit(200)
    : { data: null, error: { code: 'sem-db' } };
  const linhas = (data ?? []) as Linha[];
  const pagas = linhas.filter((l) => l.estado === 'paga');
  const total = pagas.reduce((s, l) => s + l.valor_cents, 0);

  return (
    <>
      <AdminHeading
        titulo="Loja"
        descricao="Vendas da AGORAMOZ Skills Store (PayPal). Cada venda paga cria o contacto e uma oportunidade «ganho», que segue para «Facturação»."
      />
      {error ? (
        <p role="status" className="border border-[color:var(--border)] px-4 py-3 text-sm">
          Não foi possível ler as encomendas. Confirme que a migração 0041 foi aplicada.
        </p>
      ) : (
        <>
          <p className="mb-4 text-sm">
            {pagas.length} venda(s) paga(s) · {precoUsd(total)} nas últimas 200 encomendas.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[color:var(--border)]">
                  <th className="py-2 pr-4">Data</th>
                  <th className="py-2 pr-4">Produto</th>
                  <th className="py-2 pr-4">Valor</th>
                  <th className="py-2 pr-4">Estado</th>
                  <th className="py-2 pr-4">Downloads</th>
                  <th className="py-2 pr-4">CRM</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((l) => (
                  <tr key={l.id} className="border-b border-[color:var(--border)]">
                    <td className="py-2 pr-4 tabular-nums">{new Date(l.created_at).toLocaleString('pt-PT', { timeZone: 'Africa/Maputo' })}</td>
                    <td className="py-2 pr-4">{produto(l.produto_id)?.nome ?? l.produto_id}</td>
                    <td className="py-2 pr-4 tabular-nums">{precoUsd(l.valor_cents)}</td>
                    <td className="py-2 pr-4">{ESTADO[l.estado] ?? l.estado}</td>
                    <td className="py-2 pr-4 tabular-nums">{l.downloads}</td>
                    <td className="py-2 pr-4">
                      {l.deal_id ? (
                        <Link className="underline" href={`/admin/oportunidades/${l.deal_id}`}>
                          Oportunidade
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
                {linhas.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-[color:var(--muted)]">
                      Ainda não há encomendas.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
