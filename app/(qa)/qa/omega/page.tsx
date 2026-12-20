import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CascaAdmin } from '@/components/admin/CascaAdmin';
import { AdminHeading } from '@/components/admin/primitives';
import { ProximoPasso } from '@/components/admin/omega/ProximoPasso';
import { Numero } from '@/components/admin/omega/partes';
import { proximoPasso } from '@/lib/omega/proximo-passo';

/** Pré-visualização do Modo avançado (QA visual), sem sessão nem base: tudo «SEM DADOS». */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Pré-visualização do Modo avançado', robots: { index: false, follow: false, nocache: true } };

export default function PreVisualizacaoOmega() {
  if (process.env.ADMIN_PREVIEW !== 'on' || process.env.VERCEL_ENV === 'production') notFound();
  const passo = proximoPasso({ tabelasExistem: false, integracoes: {} });
  return (
    <div data-surface="light" className="min-h-screen bg-[color:var(--surface)] text-[color:var(--on-surface)]">
      <CascaAdmin sessao={{ nome: 'Pré-visualização', email: 'qa@exemplo.test', papel: 'admin' }} inqueritos news energia direcao>
        <AdminHeading titulo="ZABATAINA OMEGA X" descricao="Pré-visualização de QA — sem sessão nem base." />
        {passo ? <ProximoPasso passo={passo} /> : null}
        <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Numero rotulo="Execuções (total)" valor={null} />
          <Numero rotulo="Em fila ou a correr" valor={null} />
          <Numero rotulo="Falhadas ou bloqueadas" valor={null} />
          <Numero rotulo="Aprovações pendentes" valor={null} />
        </section>
      </CascaAdmin>
    </div>
  );
}
