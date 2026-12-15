import { Feedback } from '@/components/admin/Feedback';
import { BotaoEnviar } from '@/components/admin/BotaoEnviar';
import { AdminHeading } from '@/components/admin/primitives';
import { agentePorId } from '@/lib/admin/agentes';
import { arquivarNotaMemoria, guardarNotaMemoria } from '@/lib/admin/memoria-actions';
import { resumoMemoria, textoMemoria } from '@/lib/agentes/memoria';
import { carregarMemoria } from '@/lib/agentes/memoria-servidor';
import { PILOTOS } from '@/lib/agentes/pilotos';
import { createSessionClient } from '@/lib/auth/client';
import { requireStaff } from '@/lib/auth/session';

export const metadata = { title: 'Memória dos agentes' };

const campo = 'mt-1.5 w-full rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-3 py-2 text-sm';

/** MEM-04 — O que cada agente de nível 3 lembra, e as notas que a equipa fixa. */
export default async function MemoriaPage({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const sessao = await requireStaff();
  const { erro, ok } = await searchParams;
  const sb = await createSessionClient();
  const admin = sessao.papel === 'admin';
  const memorias = await Promise.all(PILOTOS.map(async (p) => ({ p, m: await carregarMemoria(sb, p.agente) })));
  const gerais = memorias[0]?.m.notas.filter((n) => n.agente === '*') ?? [];

  return (
    <>
      <AdminHeading
        titulo="Memória dos agentes"
        descricao="Antes de cada pedido, os agentes de nível 3 lêem: as notas fixas da equipa, as decisões sobre as propostas deles (aprovadas ou recusadas, com o motivo) e os últimos 5 pedidos. Escreva o motivo quando recusa uma proposta: é assim que aprendem."
      />
      <Feedback erro={erro} ok={ok} textos={{ guardada: 'Nota guardada.', arquivada: 'Nota arquivada.' }} />

      {admin ? (
        <form action={guardarNotaMemoria} className="mb-10 grid max-w-2xl gap-3 rounded-xl border border-[color:var(--border)] p-5">
          <h2 className="text-lg font-medium">Fixar uma nota</h2>
          <div>
            <label htmlFor="agente" className="block text-sm font-medium">
              Para
            </label>
            <select id="agente" name="agente" className={campo} defaultValue="*">
              <option value="*">Todos os agentes de nível 3</option>
              {PILOTOS.map((p) => (
                <option key={p.agente} value={p.agente}>
                  {p.agente} · {agentePorId(p.agente)?.papel}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="nota" className="block text-sm font-medium">
              Nota
            </label>
            <p className="mt-1 text-xs text-[color:var(--muted)]">
              Um facto ou regra da casa. Ex.: «O preço mínimo de um diagnóstico é …» ou «Não propor descontos sem falar com a direcção».
            </p>
            <textarea id="nota" name="nota" required minLength={3} maxLength={500} rows={3} className={campo} />
          </div>
          <BotaoEnviar aEnviar="A guardar…">Guardar nota</BotaoEnviar>
        </form>
      ) : null}

      {gerais.length ? (
        <section className="mb-8">
          <h2 className="text-lg font-medium">Para todos</h2>
          <Notas notas={gerais} admin={admin} />
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        {memorias.map(({ p, m }) => (
          <section key={p.agente} className="rounded-xl border border-[color:var(--border)] p-5">
            <h2 className="font-medium">
              {p.agente} · {agentePorId(p.agente)?.papel}
            </h2>
            <p className="mt-1 text-xs text-[color:var(--muted)]">{resumoMemoria(m)}</p>
            <Notas notas={m.notas.filter((n) => n.agente !== '*')} admin={admin} />
            <details className="mt-4 text-xs">
              <summary className="cursor-pointer">Ver exactamente o que o agente lê</summary>
              <pre className="mt-2 max-h-96 overflow-auto rounded-md bg-black/5 p-3 whitespace-pre-wrap">{textoMemoria(m)}</pre>
            </details>
          </section>
        ))}
      </div>
    </>
  );
}

function Notas({ notas, admin }: { notas: readonly { id: string; nota: string; criado_em: string }[]; admin: boolean }) {
  if (!notas.length) return <p className="mt-3 text-sm text-[color:var(--muted)]">Sem notas fixas.</p>;
  return (
    <ul className="mt-3 grid gap-2 text-sm">
      {notas.map((n) => (
        <li key={n.id} className="flex items-start justify-between gap-3 border-t border-[color:var(--border)] pt-2">
          <span>
            {n.nota} <span className="text-xs text-[color:var(--muted)]">· {n.criado_em.slice(0, 10)}</span>
          </span>
          {admin ? (
            <form action={arquivarNotaMemoria}>
              <input type="hidden" name="id" value={n.id} />
              <button type="submit" className="text-xs underline">
                Arquivar
              </button>
            </form>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
