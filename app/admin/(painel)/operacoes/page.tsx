import Link from 'next/link';
import { Feedback } from '@/components/admin/Feedback';
import { AdminHeading } from '@/components/admin/primitives';
import { motorDisponivel } from '@/lib/admin/agentes-motor';
import { MISSOES, ROTULO_ENTREGA } from '@/lib/admin/operacoes';
import { orquestrarFormulario } from '@/lib/admin/operacoes-actions';
import { podeEscrever, requireStaff } from '@/lib/auth/session';
import { serverEnv } from '@/lib/config/env';
import { BotaoEnviar } from '@/components/admin/BotaoEnviar';

export const metadata = { title: 'Operações' };
// O agente escreve o formulário e o importador estrutura-o (até ~2 min).
export const maxDuration = 300;

const campo = 'mt-1.5 w-full rounded-md border border-[color:var(--border)] bg-[color:var(--surface)] px-3 py-2 text-sm';

/** OPS-01 — Inteligência operacional: o que os agentes fazem por si, e onde. */
export default async function OperacoesPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const sessao = await requireStaff();
  const { erro } = await searchParams;
  const env = serverEnv();
  const motor = motorDisponivel(env);
  const pode = podeEscrever(sessao.papel) && env.SURVEYS === 'on' && motor !== null;
  return (
    <>
      <AdminHeading
        titulo="Operações"
        descricao="Peça trabalho aos agentes. Cada missão diz quem a faz, o que entrega e o que precisa da sua aprovação. Os agentes propõem e preparam; publicar, enviar e cobrar é sempre decisão de uma pessoa."
      />
      <Feedback erro={erro} textos={{}} />

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {MISSOES.map((m) => (
          <li key={m.id} className="flex flex-col rounded-xl border border-[color:var(--border)] p-5">
            <p className="text-xs uppercase tracking-[0.14em] text-[color:var(--muted)]">{ROTULO_ENTREGA[m.entrega]}</p>
            <h2 className="mt-2 text-lg font-medium tracking-tight">{m.titulo}</h2>
            <p className="mt-2 text-sm italic text-[color:var(--muted)]">{m.pedido}</p>
            <dl className="mt-3 grid gap-1.5 text-sm">
              <div>
                <dt className="inline font-medium">Quem: </dt>
                <dd className="inline">{m.agente}</dd>
              </div>
              <div>
                <dt className="inline font-medium">Entrega: </dt>
                <dd className="inline">{m.resultado}</dd>
              </div>
              <div>
                <dt className="inline font-medium">Aprovação: </dt>
                <dd className="inline">{m.aprovacao}</dd>
              </div>
            </dl>
            <Link href={m.href} className="mt-auto pt-4 text-sm font-medium underline underline-offset-4">
              {m.accao} →
            </Link>
          </li>
        ))}
      </ul>

      <section id="formulario" aria-labelledby="t-form" className="mt-12 max-w-2xl scroll-mt-24 rounded-xl border border-[color:var(--border)] p-6">
        <h2 id="t-form" className="text-2xl tracking-[-0.02em]">
          Orquestrador: desenhar um formulário estratégico
        </h2>
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          O AG-01 escreve o questionário, o importador dos Inquéritos estrutura-o e abre-se o construtor com um rascunho. Nada é publicado.
          {motor ? ` Motor: ${motor}.` : ''}
        </p>
        {!pode ? (
          <p role="status" className="mt-4 text-sm">
            {env.SURVEYS !== 'on'
              ? 'Os Inquéritos estão desligados (SURVEYS=on).'
              : motor === null
                ? 'Os agentes estão desligados: falta configurar o motor (NVIDIA, Mesa ou Kimi).'
                : 'O seu papel não cria inquéritos.'}
          </p>
        ) : (
          <form action={orquestrarFormulario} className="mt-5 grid gap-4">
            <div>
              <label htmlFor="objectivo" className="block text-sm font-medium">
                Objectivo de decisão
              </label>
              <p className="mt-1 text-xs text-[color:var(--muted)]">O que vamos decidir com as respostas?</p>
              <textarea
                id="objectivo"
                name="objectivo"
                required
                minLength={10}
                maxLength={600}
                rows={3}
                className={campo}
                placeholder="Decidir que serviço de digitalização lançar primeiro para PMEs em Maputo."
              />
            </div>
            <div>
              <label htmlFor="publico" className="block text-sm font-medium">
                Quem responde
              </label>
              <input
                id="publico"
                name="publico"
                required
                minLength={3}
                maxLength={300}
                className={campo}
                placeholder="Donos e gestores de PMEs com 5 a 50 trabalhadores"
              />
            </div>
            <div>
              <label htmlFor="contexto" className="block text-sm font-medium">
                Contexto (opcional)
              </label>
              <textarea id="contexto" name="contexto" maxLength={1500} rows={3} className={campo} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="perguntas" className="block text-sm font-medium">
                  Número de perguntas
                </label>
                <input id="perguntas" name="perguntas" type="number" min={5} max={30} defaultValue={12} className={campo} />
              </div>
              <div>
                <label htmlFor="idioma" className="block text-sm font-medium">
                  Idioma
                </label>
                <select id="idioma" name="idioma" className={campo} defaultValue="pt">
                  <option value="pt">Português</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>
            <BotaoEnviar aEnviar="O orquestrador está a escrever…">Pedir ao orquestrador</BotaoEnviar>
          </form>
        )}
      </section>
    </>
  );
}
