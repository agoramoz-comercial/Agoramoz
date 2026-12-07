import Link from 'next/link';
import { AdminHeading, DataHora, EmptyState } from '@/components/admin/primitives';
import { createSessionClient } from '@/lib/auth/client';
import { requireStaff } from '@/lib/auth/session';

export const metadata = { title: 'Relatórios dos agentes' };

interface Linha {
  id: string;
  agente: string;
  pergunta: string;
  relatorio: { titulo?: string } | null;
  criado_em: string;
}

export default async function RelatoriosPage() {
  await requireStaff();
  const sb = await createSessionClient();
  const { data, error } = await sb
    .from('agentes_relatorios')
    .select('id, agente, pergunta, relatorio, criado_em')
    .order('criado_em', { ascending: false })
    .limit(100);
  const linhas = (data ?? []) as Linha[];
  return (
    <>
      <AdminHeading
        titulo="Relatórios dos agentes"
        descricao="Cada pergunta a um agente fica aqui como relatório: conclusão, números com etiqueta, gráfico, tabela, mapa e fontes."
      />
      {error ? <EmptyState titulo="Falta aplicar a migração 0033." /> : null}
      {!error && linhas.length === 0 ? <EmptyState titulo="Ainda não há relatórios." descricao="Pergunte a um agente na Central ou no Mapa AEOS." /> : null}
      <ol className="grid gap-2">
        {linhas.map((l) => (
          <li key={l.id} className="border border-[color:var(--border)] p-4">
            <Link href={`/admin/agentes/relatorios/${l.id}`} className="font-medium underline">
              {l.relatorio?.titulo ?? l.pergunta}
            </Link>
            <p className="text-xs text-[color:var(--muted)]">
              {l.agente} · <DataHora valor={l.criado_em} />
            </p>
          </li>
        ))}
      </ol>
    </>
  );
}
