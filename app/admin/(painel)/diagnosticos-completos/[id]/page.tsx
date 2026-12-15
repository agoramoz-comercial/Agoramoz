import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AdminHeading } from '@/components/admin/primitives';
import { BotaoEnviar } from '@/components/admin/BotaoEnviar';
import { Feedback } from '@/components/admin/Feedback';
import { guardarDiagnosticoCompleto } from '@/lib/admin/diagnostico-completo-actions';
import { createSessionClient } from '@/lib/auth/client';
import { podeEscrever, requireStaff } from '@/lib/auth/session';
import { abrirDiagnostico } from '@/lib/diagnostico-completo/leitura';
import { SECCOES, type Campo } from '@/lib/diagnostico-completo/modelo';

export const metadata = { title: 'Entrevista de diagnóstico' };

const INPUT = 'w-full rounded-md border border-[color:var(--border)] bg-transparent px-3 py-2 text-sm';

function Entrada({ c, valor, desligado }: { c: Campo; valor: string; desligado: boolean }) {
  const comum = { id: c.id, name: c.id, defaultValue: valor, disabled: desligado };
  if (c.tipo === 'longo') return <textarea {...comum} rows={3} maxLength={2000} className={INPUT} />;
  if (c.tipo === 'escolha' || c.tipo === 'escala') {
    const opcoes = c.tipo === 'escala' ? ['1', '2', '3', '4', '5'] : (c.opcoes ?? []);
    return (
      <select {...comum} className={`${INPUT} h-10`}>
        <option value="">—</option>
        {opcoes.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <input {...comum} inputMode={c.tipo === 'texto' ? 'text' : 'decimal'} maxLength={200} className={`${INPUT} h-10`} />
      {c.tipo === 'percentagem' && <span className="text-sm">%</span>}
    </div>
  );
}

/** A entrevista, preenchida durante a videochamada com o cliente. */
export default async function EntrevistaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erro?: string; ok?: string }>;
}) {
  const sessao = await requireStaff();
  const { id } = await params;
  const q = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const d = await abrirDiagnostico(await createSessionClient(), id);
  if (!d) notFound();
  const desligado = !podeEscrever(sessao.papel);
  const respondidas = Object.keys(d.respostas).length;

  return (
    <>
      <AdminHeading
        titulo={`Entrevista: ${d.empresa}`}
        descricao={`${respondidas} resposta(s) guardada(s). Guarde a meio da chamada; no fim, «Concluir» gera o relatório. Deixe em branco o que o cliente não souber: aparece no relatório como lacuna, nunca como palpite.`}
        accao={
          d.estado === 'concluido' ? (
            <Link className="underline" href={`/admin/diagnostico-relatorio/${d.id}`}>
              Ver relatório
            </Link>
          ) : undefined
        }
      />
      <Feedback erro={q.erro} ok={q.ok} textos={{ guardado: 'Respostas guardadas.' }} />
      <form action={guardarDiagnosticoCompleto} className="grid gap-6 pb-24">
        <input type="hidden" name="id" value={d.id} />
        <label className="grid max-w-md gap-1 text-sm font-medium">
          Empresa
          <input name="empresa" defaultValue={d.empresa} maxLength={160} disabled={desligado} className={`${INPUT} h-10`} />
        </label>
        {SECCOES.map((s, i) => (
          <details key={s.id} open={i < 2} className="rounded-lg border border-[color:var(--border)] p-4">
            <summary className="cursor-pointer">
              <span className="font-semibold">
                {String(i + 1).padStart(2, '0')} · {s.titulo}
              </span>{' '}
              <span className="text-sm text-[color:var(--muted)]">— {s.pergunta}</span>
            </summary>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {s.campos.map((c) => (
                <div key={c.id} className={c.tipo === 'longo' ? 'md:col-span-2' : undefined}>
                  <label htmlFor={c.id} className="mb-1 block text-sm">
                    {c.rotulo}
                    {c.base && <span className="ml-1 text-[color:var(--accent)]">*</span>}
                    {c.ajuda && <span className="ml-2 text-xs text-[color:var(--muted)]">{c.ajuda}</span>}
                  </label>
                  <Entrada c={c} valor={d.respostas[c.id] ?? ''} desligado={desligado} />
                </div>
              ))}
            </div>
          </details>
        ))}
        <p className="text-xs text-[color:var(--muted)]">* Base mínima (ZABATAINA M03 §006): quanto mais completa, maior a confiança do relatório.</p>
        {!desligado && (
          <div className="sticky bottom-0 flex flex-wrap gap-3 border-t border-[color:var(--border)] bg-[color:var(--surface)] py-3">
            <BotaoEnviar name="accao" value="guardar" aEnviar="A guardar…" variant="outline">
              Guardar
            </BotaoEnviar>
            <BotaoEnviar name="accao" value="concluir" aEnviar="A gerar…">
              Concluir e gerar relatório
            </BotaoEnviar>
          </div>
        )}
      </form>
    </>
  );
}
