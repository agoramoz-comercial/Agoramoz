import Link from 'next/link';
import { AdminHeading } from '@/components/admin/primitives';
import { ProximoPasso } from '@/components/admin/omega/ProximoPasso';
import { Numero } from '@/components/admin/omega/partes';
import { requireRole } from '@/lib/auth/session';
import { carregarVisao } from '@/lib/omega/dados';
import { proximoPasso } from '@/lib/omega/proximo-passo';
import { AGENTES_OMEGA } from '@/lib/omega/registo-agentes';

export const metadata = { title: 'Modo avançado · OMEGA X' };
export const dynamic = 'force-dynamic';

/** OMX-HOME — Centro Executivo (§20): só números reais; sem tabela, «SEM DADOS». */
export default async function OmegaPage() {
  await requireRole(['admin']);
  const v = await carregarVisao();
  const passo = proximoPasso({ tabelasExistem: v.tabelasExistem, integracoes: v.integracoes });
  const porImpl = AGENTES_OMEGA.reduce<Record<string, number>>((m, a) => ({ ...m, [a.estado_impl]: (m[a.estado_impl] ?? 0) + 1 }), {});
  const correr = v.tabelasExistem ? (v.porEstadoExec.RUNNING ?? 0) + (v.porEstadoExec.QUEUED ?? 0) : null;
  const falhadas = v.tabelasExistem ? (v.porEstadoExec.FAILED ?? 0) + (v.porEstadoExec.BLOCKED ?? 0) : null;

  return (
    <>
      <AdminHeading
        titulo="ZABATAINA OMEGA X"
        descricao="Modo avançado: o orquestrador escolhe a menor equipa de agentes, cada execução fica registada e tudo o que sai para fora espera a sua aprovação. Nenhum número aqui é estimado."
      />
      {passo ? (
        <div className="mb-10">
          <ProximoPasso passo={passo} />
        </div>
      ) : null}

      <section aria-label="Execução" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Numero rotulo="Execuções (total)" valor={v.totalExec} href="/admin/omega/execucoes" />
        <Numero rotulo="Em fila ou a correr" valor={correr} href="/admin/omega/execucoes" />
        <Numero rotulo="Falhadas ou bloqueadas" valor={falhadas} href="/admin/omega/execucoes" />
        <Numero rotulo="Aprovações pendentes" valor={v.aprovacoesPendentes} href="/admin/omega/aprovacoes" />
      </section>

      <section aria-label="Sistema" className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Numero rotulo="Agentes sincronizados" valor={v.agentes} href="/admin/omega/agentes" />
        <Numero rotulo="Integrações verificadas" valor={v.tabelasExistem ? v.integracoesVerificadas : null} href="/admin/omega/integracoes" />
        <Numero rotulo="Oportunidades no CRM" valor={v.oportunidades} href="/admin/oportunidades" />
        <Numero rotulo="Propostas" valor={v.propostas} href="/admin/propostas" />
      </section>

      <section className="mt-10 rounded-[22px] border border-[color:var(--border)] p-6">
        <h2 className="text-lg font-medium">Os 36 agentes, pela verdade</h2>
        <p className="mt-1 text-sm text-[color:var(--muted)]">
          Implementado = corre pelo motor de IA com o contrato de um agente ZABATAINA real. Bloqueado = falta uma integração. Pendente = contrato definido, sem
          execução.
        </p>
        <ul className="mt-4 flex flex-wrap gap-3 text-sm">
          {(['IMPLEMENTED', 'TESTED', 'VERIFIED', 'BLOCKED', 'PENDING'] as const).map((e) => (
            <li key={e} className="rounded-full border border-[color:var(--border)] px-4 py-2 tabular-nums">
              {e}: {porImpl[e] ?? 0}
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap gap-3 text-sm">
          <Link className="underline" href="/admin/omega/comando">
            Dar um objectivo ao orquestrador
          </Link>
          <Link className="underline" href="/admin/omega/estado">
            Ver o estado da implementação
          </Link>
        </div>
      </section>
    </>
  );
}
