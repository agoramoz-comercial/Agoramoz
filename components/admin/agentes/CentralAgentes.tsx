'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ROTULO_ESTADO, ROTULO_TIPO, type AccaoAgente, type EstadoAccao } from '@/lib/admin/agentes';
import type { RespostaPergunta } from '@/lib/admin/agentes-actions';
import type { AgenteResumo } from '@/lib/admin/agentes-areas';
import { cn } from '@/lib/utils/cn';
import { PerguntarAgente } from './PerguntarAgente';

type Separador = 'sessao' | 'pedir' | 'aprovacoes';
const SEPARADORES: readonly { id: Separador; rotulo: string }[] = [
  { id: 'sessao', rotulo: 'Sessão' },
  { id: 'pedir', rotulo: 'Pedir' },
  { id: 'aprovacoes', rotulo: 'Aprovações e histórico' },
];
const SISTEMAS = ['Todos', 'ZABATAINA', 'CODEFORGE', 'WIE-X'] as const;
const ESTADOS: readonly EstadoAccao[] = ['precisa_aprovacao', 'registada', 'aprovada', 'recusada'];

/**
 * AG-CENTRAL-01 — Central de agentes. Três separadores:
 * - Sessão: a Mesa de especialistas (Lovable) dentro do painel;
 * - Pedir: catálogo dos 56 agentes, pesquisa, filtro por sistema e pedido;
 * - Aprovações e histórico: propostas por estado; Aprovar/Recusar só admin.
 */
export function CentralAgentes({
  agentes,
  accoes,
  mesaUrl,
  motor,
  podePerguntar,
  podeDecidir,
  perguntar,
  decidir,
  inicial = 'pedir',
}: {
  agentes: readonly AgenteResumo[];
  accoes: readonly AccaoAgente[] | null;
  mesaUrl: string;
  motor: 'nvidia' | 'mesa' | 'kimi' | null;
  podePerguntar: boolean;
  podeDecidir: boolean;
  perguntar: (entrada: unknown) => Promise<RespostaPergunta>;
  decidir: (entrada: unknown) => Promise<{ ok: true; aviso?: string } | { ok: false; erro: string }>;
  inicial?: Separador;
}) {
  const [sep, setSep] = useState<Separador>(inicial);
  return (
    <div>
      <div role="tablist" aria-label="Central de agentes" className="mb-6 flex flex-wrap gap-2">
        {SEPARADORES.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            id={`tab-${s.id}`}
            aria-selected={sep === s.id}
            aria-controls={`painel-${s.id}`}
            onClick={() => setSep(s.id)}
            className={cn(
              'min-h-10 rounded-full border px-4 text-sm',
              sep === s.id ? 'border-[#0b0a09] bg-[#0b0a09] text-[#efe8da]' : 'border-[color:var(--border)] bg-[color:var(--surface-raised)]',
            )}
          >
            {s.rotulo}
          </button>
        ))}
      </div>
      <p className="mb-6 text-sm text-[color:var(--muted)]">
        Motor das respostas:{' '}
        {motor === 'nvidia'
          ? 'NVIDIA (build.nvidia.com)'
          : motor === 'mesa'
            ? 'Mesa de especialistas'
            : motor === 'kimi'
              ? 'Kimi (a Mesa ainda não está ligada por API)'
              : 'desligado'}
        . Os agentes analisam e propõem; nada é executado sozinho.
      </p>
      <div role="tabpanel" id={`painel-${sep}`} aria-labelledby={`tab-${sep}`}>
        {sep === 'sessao' ? <Sessao url={mesaUrl} /> : null}
        {sep === 'pedir' ? <Pedir agentes={agentes} perguntar={perguntar} podePerguntar={podePerguntar} /> : null}
        {sep === 'aprovacoes' ? <Aprovacoes accoes={accoes} agentes={agentes} podeDecidir={podeDecidir} decidir={decidir} /> : null}
      </div>
    </div>
  );
}

function Sessao({ url }: { url: string }) {
  return (
    <div className="rounded-[28px] border border-white/10 bg-[#0b0a09] p-2 text-[#efe8da] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]">
      <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2">
        <p className="text-sm">Mesa de especialistas · ZABATAINA 3000</p>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-10 content-center rounded-full bg-[#e9a35c] px-4 text-sm font-medium text-[#0b0a09]"
        >
          Abrir a Mesa num separador ↗
        </a>
      </div>
      <iframe
        src={url}
        title="Mesa de especialistas (sessão de agentes)"
        loading="lazy"
        referrerPolicy="no-referrer"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
        className="h-[78vh] min-h-[560px] w-full rounded-[22px] border-0 bg-[#121110]"
      />
      <p className="px-3 py-2 text-xs text-[#a8a092]">
        Se a Mesa aparecer em branco, o Lovable não permite ser mostrado dentro de outro site: use «Abrir a Mesa num separador».
      </p>
    </div>
  );
}

function Pedir({
  agentes,
  perguntar,
  podePerguntar,
}: {
  agentes: readonly AgenteResumo[];
  perguntar: (entrada: unknown) => Promise<RespostaPergunta>;
  podePerguntar: boolean;
}) {
  const [sistema, setSistema] = useState<(typeof SISTEMAS)[number]>('Todos');
  const [q, setQ] = useState('');
  const [escolhido, setEscolhido] = useState(agentes[0]?.id ?? '');
  const lista = useMemo(() => {
    const t = q.trim().toLowerCase();
    return agentes.filter((a) => (sistema === 'Todos' || a.sistema === sistema) && (!t || `${a.id} ${a.papel} ${a.objectivo}`.toLowerCase().includes(t)));
  }, [agentes, sistema, q]);
  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <section aria-labelledby="catalogo">
        <h2 id="catalogo" className="mb-3 text-lg font-medium">
          Catálogo ({lista.length} de {agentes.length})
        </h2>
        <div className="mb-3 flex flex-wrap gap-2">
          {SISTEMAS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={sistema === s}
              onClick={() => setSistema(s)}
              className={cn(
                'min-h-10 rounded-full border px-4 text-sm',
                sistema === s ? 'border-[#e9a35c] bg-[#e9a35c] text-[#0b0a09]' : 'border-[color:var(--border)] bg-[color:var(--surface-raised)]',
              )}
            >
              {s}
            </button>
          ))}
        </div>
        <label htmlFor="pesquisa-agente" className="sr-only">
          Pesquisar agentes
        </label>
        <input
          id="pesquisa-agente"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Pesquisar por papel ou código…"
          className="mb-3 min-h-11 w-full rounded-full border border-[color:var(--border)] bg-[color:var(--surface-raised)] px-4"
        />
        <ul role="list" className="grid max-h-[60vh] gap-2 overflow-auto pr-1">
          {lista.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                aria-pressed={escolhido === a.id}
                onClick={() => setEscolhido(a.id)}
                className={cn(
                  'w-full rounded-[18px] border p-3 text-left',
                  escolhido === a.id ? 'border-[#0b0a09] bg-[#0b0a09] text-[#efe8da]' : 'border-[color:var(--border)] bg-[color:var(--surface-raised)]',
                )}
              >
                <span className="text-xs opacity-70">
                  {a.id} · {a.sistema}
                </span>
                <span className="block font-medium">{a.papel}</span>
                <span className="block text-sm opacity-80">{a.objectivo}</span>
              </button>
            </li>
          ))}
          {!lista.length ? <li className="text-sm text-[color:var(--muted)]">Nenhum agente com esse filtro.</li> : null}
        </ul>
      </section>
      <section aria-labelledby="pedido" className="lg:sticky lg:top-24 lg:self-start">
        <h2 id="pedido" className="mb-3 text-lg font-medium">
          Pedido
        </h2>
        {escolhido ? (
          <PerguntarAgente
            key={escolhido}
            area="central"
            agentes={agentes}
            agenteInicial={escolhido}
            perguntar={perguntar}
            podePerguntar={podePerguntar}
            comContexto
          />
        ) : null}
      </section>
    </div>
  );
}

function Aprovacoes({
  accoes,
  agentes,
  podeDecidir,
  decidir,
}: {
  accoes: readonly AccaoAgente[] | null;
  agentes: readonly AgenteResumo[];
  podeDecidir: boolean;
  decidir: (entrada: unknown) => Promise<{ ok: true; aviso?: string } | { ok: false; erro: string }>;
}) {
  const router = useRouter();
  const [estado, setEstado] = useState<EstadoAccao>('precisa_aprovacao');
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [aDecidir, iniciar] = useTransition();
  if (accoes === null)
    return <p className="text-sm text-[color:var(--muted)]">O histórico não está disponível (falta a migração 0024 ou a base não respondeu).</p>;
  const contagem = (e: EstadoAccao) => accoes.filter((a) => a.estado === e).length;
  const lista = accoes.filter((a) => a.estado === estado);
  const nome = (id: string) => agentes.find((a) => a.id === id)?.papel ?? id;
  function decidirUma(id: string, decisao: 'aprovada' | 'recusada') {
    setErro(null);
    setAviso(null);
    iniciar(async () => {
      const r = await decidir({ id, decisao });
      if (!r.ok) setErro(r.erro);
      else {
        if (r.aviso) setAviso(r.aviso);
        router.refresh();
      }
    });
  }
  return (
    <div>
      {aviso ? (
        <p role="status" className="mb-4 rounded-lg border border-[color:var(--border)] bg-[color:var(--surface-raised)] px-4 py-3 text-sm">
          {aviso}
        </p>
      ) : null}
      <div className="mb-4 flex flex-wrap gap-2">
        {ESTADOS.map((e) => (
          <button
            key={e}
            type="button"
            aria-pressed={estado === e}
            onClick={() => setEstado(e)}
            className={cn(
              'inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm',
              estado === e ? 'border-[#e9a35c] bg-[#e9a35c] text-[#0b0a09]' : 'border-[color:var(--border)] bg-[color:var(--surface-raised)]',
            )}
          >
            {ROTULO_ESTADO[e]}
            <span className="rounded-full bg-[color:var(--surface)] px-1.5 text-xs tabular-nums text-[color:var(--on-surface)]">{contagem(e)}</span>
          </button>
        ))}
      </div>
      {erro ? (
        <p role="alert" className="mb-3 text-sm text-[#b3261e]">
          {erro}
        </p>
      ) : null}
      {!lista.length ? (
        <p className="text-sm text-[color:var(--muted)]">Sem propostas neste estado (últimas 60).</p>
      ) : (
        <ul role="list" className="grid gap-3">
          {lista.map((a) => (
            <li key={a.id} className="rounded-[20px] border border-[color:var(--border)] bg-[color:var(--surface-raised)] p-4">
              <p className="text-xs text-[color:var(--muted)]">
                {a.agente} · {nome(a.agente)} · {ROTULO_TIPO[a.tipo]}
                {a.alvo ? ` · ${a.alvo}` : ''} · {new Date(a.criadaEm).toLocaleString('pt-PT')}
              </p>
              <p className="mt-1 font-medium">{a.titulo}</p>
              {a.descricao ? <p className="text-sm text-[color:var(--muted)]">{a.descricao}</p> : null}
              {a.estado === 'precisa_aprovacao' && podeDecidir ? (
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={aDecidir}
                    onClick={() => decidirUma(a.id, 'aprovada')}
                    className="min-h-10 rounded-full bg-[#e9a35c] px-4 text-sm font-medium text-[#0b0a09] disabled:opacity-50"
                  >
                    Aprovar
                  </button>
                  <button
                    type="button"
                    disabled={aDecidir}
                    onClick={() => decidirUma(a.id, 'recusada')}
                    className="min-h-10 rounded-full border border-[color:var(--border)] px-4 text-sm disabled:opacity-50"
                  >
                    Recusar
                  </button>
                </div>
              ) : null}
              {a.estado === 'precisa_aprovacao' && !podeDecidir ? (
                <p className="mt-2 text-xs text-[color:var(--muted)]">Só um administrador pode aprovar ou recusar.</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-[color:var(--muted)]">
        Aprovar regista a decisão no registo de auditoria; a execução continua a ser feita por uma pessoa.
      </p>
    </div>
  );
}
