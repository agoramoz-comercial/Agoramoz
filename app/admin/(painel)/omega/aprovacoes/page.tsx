import Link from 'next/link';
import { Feedback } from '@/components/admin/Feedback';
import { AdminHeading, DataHora } from '@/components/admin/primitives';
import { botao, botaoClaro, campo, SemTabelas } from '@/components/admin/omega/partes';
import { decidirAprovacao } from '@/lib/admin/omega-actions';
import { createSessionClient } from '@/lib/auth/client';
import { requireRole } from '@/lib/auth/session';
import { semTabela } from '@/lib/omega/dados';

export const metadata = { title: 'Aprovações · OMEGA X' };

interface Aprov {
  id: string;
  execucao_id: string | null;
  categoria: string;
  titulo: string;
  parametros: Record<string, unknown>;
  parametros_hash: string;
  estado: string;
  expira_em: string;
  decidido_em: string | null;
  motivo: string | null;
  criado_em: string;
}

const CATEGORIA: Readonly<Record<string, string>> = {
  EXTERNAL_COMMUNICATION: 'Comunicação externa',
  FINANCIAL_COMMITMENT: 'Compromisso financeiro',
  LEGAL_COMMITMENT: 'Compromisso legal',
  SENSITIVE_DATA_ACCESS: 'Acesso a dados sensíveis',
  CAMPAIGN_EXECUTION: 'Execução de campanha',
  PRODUCTION_CHANGE: 'Mudança em produção',
  DESTRUCTIVE_ACTION: 'Acção destrutiva',
};

/** OMX-AP-UI — Aprovar ou recusar exactamente o que se vê (o hash dos parâmetros segue no formulário). */
export default async function AprovacoesPage({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  await requireRole(['admin']);
  const { erro, ok } = await searchParams;
  const sb = await createSessionClient();
  const { data, error } = await sb.from('omega_aprovacoes').select('*').order('criado_em', { ascending: false }).limit(100);
  const lista = (data ?? []) as Aprov[];
  const pendentes = lista.filter((a) => a.estado === 'PENDENTE');
  const outras = lista.filter((a) => a.estado !== 'PENDENTE');

  return (
    <>
      <AdminHeading
        titulo="Aprovações"
        descricao="Tudo o que sai para fora (mensagens, campanhas, compromissos, mudanças em produção) espera aqui. Se os parâmetros mudarem depois de abrir a página, a decisão é recusada e tem de rever."
      />
      <Feedback erro={erro} ok={ok} textos={{ aprovada: 'Aprovada. A execução voltou à fila.', recusada: 'Recusada. A execução foi cancelada.' }} />
      {semTabela(error?.code) ? (
        <SemTabelas />
      ) : (
        <>
          {pendentes.length ? (
            <ul className="grid gap-4">
              {pendentes.map((a) => (
                <li key={a.id} className="rounded-[22px] border border-[color:var(--border)] p-5">
                  <p className="text-xs tracking-[0.14em] text-[color:var(--muted)] uppercase">{CATEGORIA[a.categoria] ?? a.categoria}</p>
                  <h2 className="mt-1 font-medium">{a.titulo}</h2>
                  <pre className="mt-3 max-h-60 overflow-auto rounded-md bg-black/5 p-3 text-xs whitespace-pre-wrap">
                    {JSON.stringify(a.parametros, null, 2)}
                  </pre>
                  <p className="mt-2 text-xs text-[color:var(--muted)]">
                    Expira <DataHora valor={a.expira_em} />
                    {a.execucao_id ? (
                      <>
                        {' · '}
                        <Link className="underline" href={`/admin/omega/execucoes/${a.execucao_id}`}>
                          ver execução
                        </Link>
                      </>
                    ) : null}
                  </p>
                  <form action={decidirAprovacao} className="mt-4 grid gap-3">
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="hash" value={a.parametros_hash} />
                    <label className="text-sm">
                      Motivo (obrigatório para recusar)
                      <input name="motivo" maxLength={500} className={campo} />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button type="submit" name="decisao" value="APROVADA" className={botao}>
                        Aprovar
                      </button>
                      <button type="submit" name="decisao" value="RECUSADA" className={botaoClaro}>
                        Recusar
                      </button>
                    </div>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-[color:var(--muted)]">Nenhuma aprovação pendente.</p>
          )}
          {outras.length ? (
            <section className="mt-10">
              <h2 className="text-lg font-medium">Histórico</h2>
              <ul className="mt-3 grid gap-2 text-sm">
                {outras.map((a) => (
                  <li key={a.id} className="rounded-xl border border-[color:var(--border)] p-3">
                    <strong>{a.estado}</strong> · {a.titulo} · <DataHora valor={a.decidido_em ?? a.criado_em} />
                    {a.motivo ? ` · ${a.motivo}` : ''}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </>
  );
}
