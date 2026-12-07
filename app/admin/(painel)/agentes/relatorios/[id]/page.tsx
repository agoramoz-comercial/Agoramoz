import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Imprimir } from '@/components/admin/relatorios/Imprimir';
import { RelatorioAgente } from '@/components/admin/relatorios/RelatorioAgente';
import type { Fonte } from '@/lib/admin/agentes-studio';
import { lerRelatorio } from '@/lib/admin/relatorio-agente';
import { createSessionClient } from '@/lib/auth/client';
import { requireStaff } from '@/lib/auth/session';

export const metadata = { title: 'Relatório do agente' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function RelatorioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  await requireStaff();
  const sb = await createSessionClient();
  const { data } = await sb.from('agentes_relatorios').select('agente, pergunta, resposta, relatorio, fontes, criado_em').eq('id', id).maybeSingle();
  if (!data) notFound();
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap justify-between gap-3 print:hidden">
        <Link href="/admin/agentes/relatorios" className="min-h-11 content-center underline">
          ← Todos os relatórios
        </Link>
        <Imprimir />
      </div>
      <RelatorioAgente
        agente={data.agente as string}
        pergunta={data.pergunta as string}
        resposta={data.resposta as string}
        relatorio={lerRelatorio(data.relatorio)}
        fontes={(data.fontes ?? []) as Fonte[]}
        criado={data.criado_em as string}
      />
    </div>
  );
}
