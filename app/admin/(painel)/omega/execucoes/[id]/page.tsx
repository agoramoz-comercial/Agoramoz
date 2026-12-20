import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BotaoEnviar } from '@/components/admin/BotaoEnviar';
import { Feedback } from '@/components/admin/Feedback';
import { AdminHeading, DataHora } from '@/components/admin/primitives';
import { botaoClaro, EstadoExec } from '@/components/admin/omega/partes';
import { cancelarExecucao, correrExecucao } from '@/lib/admin/omega-actions';
import { createSessionClient } from '@/lib/auth/client';
import { requireRole } from '@/lib/auth/session';
import { podeCancelar, type EstadoExecucao } from '@/lib/omega/execucao';
import { agenteOmega, executavel, type SaidaExecucao } from '@/lib/omega/registo-agentes';

export const metadata = { title: 'Execução · OMEGA X' };
export const maxDuration = 300;

interface Exec {
  id: string;
  agente: string;
  estado: EstadoExecucao;
  objectivo: string;
  entrada: Record<string, unknown>;
  saida: SaidaExecucao | null;
  pai: string | null;
  tentativas: number;
  max_tentativas: number;
  erro: string | null;
  modelo: string | null;
  idempotency_key: string;
  criado_em: string;
  iniciado_em: string | null;
  terminado_em: string | null;
}

const CORRE: readonly EstadoExecucao[] = ['VALIDATED', 'QUEUED', 'WAITING_FOR_DEPENDENCY', 'FAILED', 'BLOCKED'];

/** OMX-EX-DET — Uma execução: entrada, saída validada, evidência, erros, equipa e aprovações. */
export default async function ExecucaoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erro?: string; ok?: string }>;
}) {
  await requireRole(['admin']);
  const { id } = await params;
  const { erro, ok } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const sb = await createSessionClient();
  const { data } = await sb.from('omega_execucoes').select('*').eq('id', id).maybeSingle<Exec>();
  if (!data) notFound();
  const [{ data: filhos }, { data: aprov }] = await Promise.all([
    sb.from('omega_execucoes').select('id, agente, estado').eq('pai', id).order('criado_em'),
    sb.from('omega_aprovacoes').select('id, categoria, titulo, estado').eq('execucao_id', id),
  ]);
  const a = agenteOmega(data.agente);
  const podeCorrer = CORRE.includes(data.estado) && data.tentativas < data.max_tentativas && a && executavel(a);

  return (
    <>
      <AdminHeading
        titulo={`${data.agente} · ${a?.nome ?? ''}`}
        descricao={data.objectivo}
        accao={
          <div className="flex flex-wrap gap-2">
            {podeCorrer ? (
              <form action={correrExecucao}>
                <input type="hidden" name="id" value={data.id} />
                <BotaoEnviar aEnviar="O agente está a trabalhar… (até 2 minutos)">{data.estado === 'FAILED' ? 'Tentar de novo' : 'Correr'}</BotaoEnviar>
              </form>
            ) : null}
            {podeCancelar(data.estado) ? (
              <form action={cancelarExecucao}>
                <input type="hidden" name="id" value={data.id} />
                <button type="submit" className={botaoClaro}>
                  Cancelar
                </button>
              </form>
            ) : null}
          </div>
        }
      />
      <Feedback
        erro={erro}
        ok={ok}
        textos={{
          planeada: 'Plano criado. Corra cada agente da equipa e, no fim, o orquestrador para consolidar.',
          corrida: 'Execução terminada. Veja o resultado.',
          cancelada: 'Execução cancelada.',
          bloqueada: 'Execução bloqueada: canal externo por implementar.',
        }}
      />
      <dl className="mb-8 grid gap-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-[color:var(--muted)]">Estado</dt>
          <dd className="mt-1">
            <EstadoExec estado={data.estado} />
          </dd>
        </div>
        <div>
          <dt className="text-[color:var(--muted)]">Tentativas</dt>
          <dd className="mt-1 tabular-nums">
            {data.tentativas} / {data.max_tentativas}
          </dd>
        </div>
        <div>
          <dt className="text-[color:var(--muted)]">Criada · terminada</dt>
          <dd className="mt-1">
            <DataHora valor={data.criado_em} /> · <DataHora valor={data.terminado_em} />
          </dd>
        </div>
        <div>
          <dt className="text-[color:var(--muted)]">Modelo</dt>
          <dd className="mt-1 break-all">{data.modelo ?? '—'}</dd>
        </div>
      </dl>
      {data.pai ? (
        <p className="mb-6 text-sm">
          Parte do plano{' '}
          <Link className="underline" href={`/admin/omega/execucoes/${data.pai}`}>
            do orquestrador
          </Link>
          .
        </p>
      ) : null}
      {data.erro ? <p className="mb-6 rounded-xl border border-[color:var(--color-signal-700)] p-4 text-sm">{data.erro}</p> : null}

      {filhos?.length ? (
        <section className="mb-8">
          <h2 className="text-lg font-medium">Equipa escolhida</h2>
          {typeof data.entrada.justificacao === 'string' ? <p className="mt-1 text-sm text-[color:var(--muted)]">{data.entrada.justificacao}</p> : null}
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {(filhos as { id: string; agente: string; estado: EstadoExecucao }[]).map((f) => (
              <li key={f.id}>
                <Link
                  href={`/admin/omega/execucoes/${f.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[color:var(--border)] p-3 text-sm hover:border-[#0b0a09]/40"
                >
                  <span>
                    {f.agente} · {agenteOmega(f.agente)?.nome}
                  </span>
                  <EstadoExec estado={f.estado} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {data.saida ? (
        <section className="mb-8 grid gap-4">
          <h2 className="text-lg font-medium">Resultado (validado contra o contrato)</h2>
          <p className="text-sm">{data.saida.resumo}</p>
          <ol className="grid list-decimal gap-1 ps-5 text-sm">
            {data.saida.entregaveis.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ol>
          {data.saida.evidencia.length ? (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[color:var(--muted)]">
                  <th className="py-1">Afirmação</th>
                  <th>Nível</th>
                  <th>Fonte</th>
                </tr>
              </thead>
              <tbody>
                {data.saida.evidencia.map((ev) => (
                  <tr key={ev.afirmacao} className="border-t border-[color:var(--border)] align-top">
                    <td className="py-1.5 pe-3">{ev.afirmacao}</td>
                    <td className="pe-3">[{ev.nivel}]</td>
                    <td>{ev.fonte || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
          {data.saida.riscos.length ? <p className="text-sm">Riscos: {data.saida.riscos.join(' · ')}</p> : null}
        </section>
      ) : null}

      {aprov?.length ? (
        <section className="mb-8">
          <h2 className="text-lg font-medium">Acções externas (aprovação humana)</h2>
          <ul className="mt-3 grid gap-2 text-sm">
            {(aprov as { id: string; categoria: string; titulo: string; estado: string }[]).map((p) => (
              <li key={p.id} className="rounded-xl border border-[color:var(--border)] p-3">
                [{p.categoria}] {p.titulo} — <strong>{p.estado}</strong>
              </li>
            ))}
          </ul>
          <Link href="/admin/omega/aprovacoes" className="mt-3 inline-block text-sm underline">
            Decidir nas Aprovações
          </Link>
        </section>
      ) : null}

      <details className="text-xs">
        <summary className="cursor-pointer">Entrada e chave de idempotência</summary>
        <pre className="mt-2 max-h-72 overflow-auto rounded-md bg-black/5 p-3 whitespace-pre-wrap">
          {JSON.stringify({ idempotency_key: data.idempotency_key, entrada: data.entrada }, null, 2)}
        </pre>
      </details>
    </>
  );
}
