import Link from 'next/link';
import { BotaoEnviar } from '@/components/admin/BotaoEnviar';
import { Feedback } from '@/components/admin/Feedback';
import { AdminHeading } from '@/components/admin/primitives';
import { sincronizarAgentes } from '@/lib/admin/omega-actions';
import { createSessionClient } from '@/lib/auth/client';
import { requireRole } from '@/lib/auth/session';
import { semTabela } from '@/lib/omega/dados';
import { AGENTES_OMEGA, FERRAMENTAS } from '@/lib/omega/registo-agentes';

export const metadata = { title: 'Registo de agentes · OMEGA X' };

/** OMX-AG-UI — Os 36 contratos, o estado real e as métricas de execução de cada agente. */
export default async function AgentesOmegaPage({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string; d?: string }> }) {
  await requireRole(['admin']);
  const { erro, ok, d } = await searchParams;
  const sb = await createSessionClient();
  const [{ data: sinc, error }, { data: execs }] = await Promise.all([
    sb.from('omega_agentes').select('id, versao, actualizado_em'),
    sb.from('omega_execucoes').select('agente, estado').limit(2000),
  ]);
  const tabelas = !semTabela(error?.code);
  const metricas = new Map<string, { total: number; ok: number; falha: number }>();
  for (const e of (execs ?? []) as { agente: string; estado: string }[]) {
    const m = metricas.get(e.agente) ?? { total: 0, ok: 0, falha: 0 };
    m.total += 1;
    if (e.estado === 'SUCCEEDED') m.ok += 1;
    if (e.estado === 'FAILED' || e.estado === 'BLOCKED') m.falha += 1;
    metricas.set(e.agente, m);
  }
  const sincronizados = new Set(((sinc ?? []) as { id: string }[]).map((s) => s.id));
  const departamentos = [...new Set(AGENTES_OMEGA.map((a) => a.departamento))];
  const lista = d ? AGENTES_OMEGA.filter((a) => a.departamento === d) : AGENTES_OMEGA;

  return (
    <>
      <AdminHeading
        titulo="Registo de agentes"
        descricao="Os 36 agentes do OMEGA X com o contrato completo (§5). O código é a fonte de verdade; «Sincronizar» escreve-o na base."
        accao={
          tabelas ? (
            <form action={sincronizarAgentes}>
              <BotaoEnviar aEnviar="A sincronizar…">Sincronizar agentes ({sincronizados.size}/36 na base)</BotaoEnviar>
            </form>
          ) : (
            <span className="text-sm text-[color:var(--muted)]">SEM DADOS — aplique a 0046</span>
          )
        }
      />
      <Feedback erro={erro} ok={ok} textos={{ sincronizados: 'Registo sincronizado: 36 agentes na base.' }} />
      <nav aria-label="Departamentos" className="mb-6 flex flex-wrap gap-2 text-sm">
        <Link
          href="/admin/omega/agentes"
          className={`rounded-full border px-4 py-2 ${!d ? 'border-[#0b0a09] bg-[#0b0a09] text-[#efe8da]' : 'border-[color:var(--border)]'}`}
        >
          Todos
        </Link>
        {departamentos.map((x) => (
          <Link
            key={x}
            href={`/admin/omega/agentes?d=${encodeURIComponent(x)}`}
            className={`rounded-full border px-4 py-2 ${d === x ? 'border-[#0b0a09] bg-[#0b0a09] text-[#efe8da]' : 'border-[color:var(--border)]'}`}
          >
            {x}
          </Link>
        ))}
      </nav>
      <div className="grid gap-4 lg:grid-cols-2">
        {lista.map((a) => {
          const m = metricas.get(a.id);
          return (
            <details key={a.id} className="rounded-[22px] border border-[color:var(--border)] p-5">
              <summary className="cursor-pointer list-none">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-medium">
                    <span className="text-[color:var(--muted)] tabular-nums">{a.id}</span> {a.nome}
                  </h2>
                  <span className="rounded-full border border-[color:var(--border)] px-3 py-1 text-xs tracking-[0.12em]">{a.estado_impl}</span>
                </div>
                <p className="mt-2 text-sm text-[color:var(--muted)]">{a.objectivo}</p>
                <p className="mt-2 text-xs text-[color:var(--muted)] tabular-nums">
                  {a.departamento} · base {a.agente_base ?? '—'} · execuções {m?.total ?? 0} · sucesso {m?.ok ?? 0} · falhas {m?.falha ?? 0}
                  {tabelas && !sincronizados.has(a.id) ? ' · por sincronizar' : ''}
                </p>
              </summary>
              {a.bloqueio ? <p className="mt-3 text-sm font-medium">Bloqueio: {a.bloqueio}</p> : null}
              <dl className="mt-4 grid gap-2 text-sm">
                <dt className="font-medium">Ferramentas permitidas</dt>
                <dd>{a.contrato.allowed_tools.map((f) => FERRAMENTAS[f]).join(' · ')}</dd>
                <dt className="font-medium">Proibido</dt>
                <dd>{a.contrato.prohibited_actions.join(' · ')}</dd>
                <dt className="font-medium">Política de aprovação</dt>
                <dd>{a.contrato.approval_policy}</dd>
                <dt className="font-medium">Timeout · tentativas</dt>
                <dd>
                  {a.contrato.execution_timeout}s · até {a.contrato.retry_policy.max}, backoff exponencial, externas {a.contrato.retry_policy.externas}
                </dd>
                <dt className="font-medium">Memória</dt>
                <dd>{a.contrato.memory_scope.join(' · ')}</dd>
                <dt className="font-medium">Critérios de avaliação</dt>
                <dd>{a.contrato.evaluation_criteria.join(' · ')}</dd>
              </dl>
              <details className="mt-3 text-xs">
                <summary className="cursor-pointer">Esquemas de entrada e saída (JSON)</summary>
                <pre className="mt-2 max-h-72 overflow-auto rounded-md bg-black/5 p-3">
                  {JSON.stringify({ input: a.contrato.input_schema, output: a.contrato.output_schema }, null, 2)}
                </pre>
              </details>
            </details>
          );
        })}
      </div>
    </>
  );
}
