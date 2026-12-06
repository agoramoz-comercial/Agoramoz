import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CascaAdmin } from '@/components/admin/CascaAdmin';
import { AdminHeading } from '@/components/admin/primitives';
import { CriadorPropostaIA } from '@/components/admin/propostas/CriadorPropostaIA';
import { motorPropostasLigado } from '@/lib/propostas/ia/motor';
import { gerarQa } from './acoes';

/**
 * Pré-visualização de «Criar proposta com IA» para o QA visual, sem sessão
 * nem base, com o motor simulado. Só com `ADMIN_PREVIEW=on` fora da Vercel.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 300;
export const metadata: Metadata = { title: 'Pré-visualização: proposta com IA', robots: { index: false, follow: false, nocache: true } };

export default function QaPropostaIA() {
  if (process.env.ADMIN_PREVIEW !== 'on' || process.env.VERCEL_ENV !== undefined) notFound();
  return (
    <div data-surface="light" className="min-h-screen bg-[color:var(--surface)] text-[color:var(--on-surface)]">
      <CascaAdmin sessao={{ nome: 'Pré-visualização', email: 'qa@exemplo.test', papel: 'admin' }}>
        <div className="print:hidden">
          <AdminHeading titulo="Criar proposta com IA (pré-visualização)" descricao="QA — motor simulado e dados de EXEMPLO." />
        </div>
        <CriadorPropostaIA gerar={gerarQa} motorLigado={motorPropostasLigado()} hoje="2026-12-06" oportunidades={null} />
      </CascaAdmin>
    </div>
  );
}
