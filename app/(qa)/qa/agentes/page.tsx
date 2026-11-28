import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CascaAdmin } from '@/components/admin/CascaAdmin';
import { CentralAgentes } from '@/components/admin/agentes/CentralAgentes';
import { AdminHeading } from '@/components/admin/primitives';
import { ACCOES_QA } from '@/lib/admin/aeos-qa-dados';
import { agentesResumo } from '@/lib/admin/agentes-areas';
import { MESA_URL } from '@/lib/admin/agentes-studio';
import { decidirQa, perguntarQa } from '../aeos/acoes';

/** Pré-visualização da Central de agentes (QA visual), sem sessão nem base. `?s=sessao|aprovacoes`. */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Pré-visualização da Central de agentes', robots: { index: false, follow: false, nocache: true } };

export default async function PreVisualizacaoAgentes({ searchParams }: { searchParams: Promise<{ s?: string; papel?: string }> }) {
  if (process.env.ADMIN_PREVIEW !== 'on' || process.env.VERCEL_ENV === 'production') notFound();
  const { s, papel } = await searchParams;
  const admin = papel !== 'comercial';
  return (
    <div data-surface="light" className="min-h-screen bg-[color:var(--surface)] text-[color:var(--on-surface)]">
      <p role="note" className="bg-[color:var(--on-surface)] px-4 py-2 text-center text-xs text-[color:var(--surface)]">
        Pré-visualização de QA — sem sessão nem base.
      </p>
      <CascaAdmin sessao={{ nome: 'Pré-visualização', email: 'qa@exemplo.test', papel: admin ? 'admin' : 'comercial' }} inqueritos news energia direcao>
        <AdminHeading titulo="Central de agentes" descricao="Exemplo de QA: dados de exemplo." />
        <CentralAgentes
          agentes={agentesResumo()}
          accoes={ACCOES_QA}
          mesaUrl={MESA_URL}
          motor="kimi"
          podePerguntar
          podeDecidir={admin}
          perguntar={perguntarQa}
          decidir={decidirQa}
          inicial={s === 'sessao' || s === 'aprovacoes' ? s : 'pedir'}
        />
      </CascaAdmin>
    </div>
  );
}
