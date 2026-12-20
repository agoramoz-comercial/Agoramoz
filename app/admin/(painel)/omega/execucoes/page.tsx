import Link from 'next/link';
import { AdminHeading, DataHora } from '@/components/admin/primitives';
import { EstadoExec, SemTabelas } from '@/components/admin/omega/partes';
import { createSessionClient } from '@/lib/auth/client';
import { requireRole } from '@/lib/auth/session';
import { semTabela } from '@/lib/omega/dados';
import { ESTADOS, type EstadoExecucao } from '@/lib/omega/execucao';
import { agenteOmega } from '@/lib/omega/registo-agentes';

export const metadata = { title: 'Execuções · OMEGA X' };

interface Linha {
  id: string;
  agente: string;
  estado: EstadoExecucao;
  objectivo: string;
  pai: string | null;
  tentativas: number;
  criado_em: string;
}

/** OMX-EX-UI — Todas as execuções, as mais recentes primeiro, com filtro por estado. */
export default async function ExecucoesPage({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  await requireRole(['admin']);
  const { e } = await searchParams;
  const filtro = (ESTADOS as readonly string[]).includes(e ?? '') ? (e as EstadoExecucao) : undefined;
  const sb = await createSessionClient();
  let q = sb.from('omega_execucoes').select('id, agente, estado, objectivo, pai, tentativas, criado_em').order('criado_em', { ascending: false }).limit(100);
  if (filtro) q = q.eq('estado', filtro);
  const { data, error } = await q;
  const linhas = (data ?? []) as Linha[];

  return (
    <>
      <AdminHeading
        titulo="Execuções"
        descricao="Cada tarefa de cada agente, com estado, tentativas e resultado. As de consolidação são do OX-01 (orquestrador)."
      />
      {semTabela(error?.code) ? (
        <SemTabelas />
      ) : (
        <>
          <nav aria-label="Estados" className="mb-6 flex flex-wrap gap-2 text-xs">
            <Link
              href="/admin/omega/execucoes"
              className={`rounded-full border px-3 py-1.5 ${!filtro ? 'bg-[#0b0a09] text-[#efe8da]' : 'border-[color:var(--border)]'}`}
            >
              Todas
            </Link>
            {ESTADOS.map((s) => (
              <Link
                key={s}
                href={`/admin/omega/execucoes?e=${s}`}
                className={`rounded-full border px-3 py-1.5 ${filtro === s ? 'bg-[#0b0a09] text-[#efe8da]' : 'border-[color:var(--border)]'}`}
              >
                {s}
              </Link>
            ))}
          </nav>
          {linhas.length ? (
            <ul className="grid gap-2">
              {linhas.map((l) => (
                <li key={l.id}>
                  <Link
                    href={`/admin/omega/execucoes/${l.id}`}
                    className="grid gap-1 rounded-xl border border-[color:var(--border)] p-4 hover:border-[#0b0a09]/40 sm:grid-cols-[8rem_1fr_auto] sm:items-center sm:gap-4"
                  >
                    <span className="text-sm tabular-nums">
                      {l.agente}
                      {l.pai ? '' : ' · líder'}
                    </span>
                    <span className="min-w-0 text-sm">
                      <span className="font-medium">{agenteOmega(l.agente)?.nome}</span> —{' '}
                      <span className="text-[color:var(--muted)]">{l.objectivo.slice(0, 140)}</span>
                    </span>
                    <span className="flex items-center gap-3 text-xs text-[color:var(--muted)]">
                      <DataHora valor={l.criado_em} />
                      <EstadoExec estado={l.estado} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-[color:var(--muted)]">SEM DADOS — ainda nenhuma execução{filtro ? ' neste estado' : ''}. Comece no Centro de Comando.</p>
          )}
        </>
      )}
    </>
  );
}
