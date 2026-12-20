import { BotaoEnviar } from '@/components/admin/BotaoEnviar';
import { Feedback } from '@/components/admin/Feedback';
import { AdminHeading } from '@/components/admin/primitives';
import { ProximoPasso } from '@/components/admin/omega/ProximoPasso';
import { sincronizarRegisto } from '@/lib/admin/omega-actions';
import { createSessionClient } from '@/lib/auth/client';
import { requireRole } from '@/lib/auth/session';
import { semTabela } from '@/lib/omega/dados';
import { REGISTO } from '@/lib/omega/proximo-passo';

export const metadata = { title: 'Estado da implementação · OMEGA X' };

/** OMX-REG-UI — O registo de implementação (§2): entregável, estado real, evidência, bloqueio e próxima acção. */
export default async function EstadoPage({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string; t?: string }> }) {
  await requireRole(['admin']);
  const { erro, ok, t } = await searchParams;
  const sb = await createSessionClient();
  const { error } = await sb.from('omega_registo').select('task_id', { head: true, count: 'exact' });
  const tarefa = REGISTO.find((r) => r.task_id === t && r.guia);

  return (
    <>
      <AdminHeading
        titulo="Estado da implementação"
        descricao="IMPLEMENTED = código feito. TESTED = com testes automáticos a passar. VERIFIED = confirmado em produção com evidência. BLOCKED = espera algo externo. PENDING = fase seguinte."
        accao={
          semTabela(error?.code) ? null : (
            <form action={sincronizarRegisto}>
              <BotaoEnviar aEnviar="A sincronizar…">Sincronizar registo</BotaoEnviar>
            </form>
          )
        }
      />
      <Feedback erro={erro} ok={ok} textos={{ sincronizado: 'Registo de implementação guardado na base.' }} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[48rem] text-left text-sm">
          <thead className="text-xs text-[color:var(--muted)]">
            <tr>
              <th className="py-2 pe-3">Tarefa</th>
              <th className="pe-3">Estado</th>
              <th className="pe-3">Evidência</th>
              <th className="pe-3">Bloqueio</th>
              <th>Próxima acção</th>
            </tr>
          </thead>
          <tbody>
            {REGISTO.map((r) => (
              <tr key={r.task_id} className="border-t border-[color:var(--border)] align-top">
                <td className="py-3 pe-3">
                  <span className="text-xs text-[color:var(--muted)] tabular-nums">{r.task_id}</span>
                  <br />
                  <span className="font-medium">{r.titulo}</span>
                  <br />
                  <span className="text-xs text-[color:var(--muted)]">{r.objectivo}</span>
                </td>
                <td className="pe-3 text-xs tracking-[0.1em]">{r.estado}</td>
                <td className="pe-3 text-xs">{r.evidencia || '—'}</td>
                <td className="pe-3 text-xs">{r.bloqueios || '—'}</td>
                <td className="text-xs">
                  {r.proxima_accao}
                  {r.guia ? (
                    <>
                      <br />
                      <a className="underline" href={`/admin/omega/estado?t=${r.task_id}#proximo-passo`}>
                        Passo a passo e prompt
                      </a>
                    </>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {tarefa?.guia ? (
        <div className="mt-10">
          <ProximoPasso passo={{ ...tarefa.guia, origem: tarefa.task_id }} />
        </div>
      ) : null}
    </>
  );
}
