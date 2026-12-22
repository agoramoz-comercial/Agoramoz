import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CascaAdmin } from '@/components/admin/CascaAdmin';
import { EscolherLinha, GerirDiagnosticos } from '@/components/admin/diagnosticos/GerirDiagnosticos';
import { AdminHeading, DataTable, StateBadge } from '@/components/admin/primitives';
import { accoesDaVista, type VistaDiagnosticos } from '@/lib/admin/diagnosticos-gestao';
import { ESTADO_DIAGNOSTICO } from '@/lib/admin/labels';

/** Pré-visualização das acções em lote dos diagnósticos (QA visual), sem sessão nem base. Pessoas fictícias. */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Pré-visualização dos diagnósticos', robots: { index: false, follow: false, nocache: true } };

const LINHAS = [1, 2, 3, 4, 5].map((n) => ({ id: `00000000-0000-4000-8000-00000000000${n}`, nome: `Pessoa de teste ${n}` }));

export default async function PreVisualizacaoDiagnosticos({ searchParams }: { searchParams: Promise<{ vista?: string; papel?: string }> }) {
  if (process.env.ADMIN_PREVIEW !== 'on' || process.env.VERCEL_ENV !== undefined) notFound();
  const q = await searchParams;
  const vista: VistaDiagnosticos = q.vista === 'cancelados' || q.vista === 'reciclagem' ? q.vista : 'activos';
  const papel = q.papel === 'comercial' ? 'comercial' : 'admin';
  return (
    <div data-surface="light" className="min-h-screen bg-[color:var(--surface)] text-[color:var(--on-surface)]">
      <CascaAdmin sessao={{ nome: 'Pré-visualização', email: 'qa@exemplo.test', papel }} inqueritos news energia direcao>
        <AdminHeading titulo="Diagnósticos" descricao="Pré-visualização de QA — sem sessão nem base." />
        <GerirDiagnosticos form="lote-diagnosticos" vista={vista} accoes={accoesDaVista(vista, papel)} />
        <DataTable
          legenda="Diagnósticos de teste"
          linhas={LINHAS}
          chaveDe={(l) => l.id}
          vazio={null}
          colunas={[
            { chave: 'escolher', cabecalho: '', render: (l) => <EscolherLinha form="lote-diagnosticos" id={l.id} rotulo={l.nome} /> },
            { chave: 'quem', cabecalho: 'Contacto', render: (l) => l.nome },
            { chave: 'estado', cabecalho: 'Estado', render: () => <StateBadge rotulo={ESTADO_DIAGNOSTICO.computed} /> },
            { chave: 'pontuacao', cabecalho: 'Pontuação', numerico: true, render: () => 42 },
          ]}
        />
      </CascaAdmin>
    </div>
  );
}
