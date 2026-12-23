import { notFound } from 'next/navigation';
import { DocumentoDiagnostico } from '@/components/admin/diagnostico/Documento';
import { createSessionClient } from '@/lib/auth/client';
import { requireStaff } from '@/lib/auth/session';
import { abrirDiagnostico } from '@/lib/diagnostico-completo/leitura';
import { produtoConhecido } from '@/lib/loja/produtos';
import { gerarRelatorio } from '@/lib/diagnostico-completo/relatorio';

export const metadata = { title: 'Relatório de diagnóstico' };

/** O relatório do Diagnóstico Completo, gerado das respostas guardadas. */
export default async function RelatorioPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const d = await abrirDiagnostico(await createSessionClient(), id);
  if (!d) notFound();
  const r = gerarRelatorio(d.respostas, d.empresa, d.concluido_em ? new Date(d.concluido_em) : new Date());
  return <DocumentoDiagnostico r={r} id={d.id} produtoId={d.produto_id} nome={(await produtoConhecido(d.produto_id))?.nome} />;
}
