'use client';

import Link from 'next/link';
import { useMemo, useRef, useState, useTransition } from 'react';
import { ArrowUpRight, Bot, Download, Network, Plus, Search, Sparkles, Workflow, X } from 'lucide-react';
import { ROTULO_ESTADO, type AccaoAgente, type EstadoAccao } from '@/lib/admin/agentes';
import type { AgenteResumo } from '@/lib/admin/agentes-areas';
import type { RespostaAutomacao, RespostaPlaneamento } from '@/lib/admin/orquestra-actions';
import type { Classe } from '@/lib/orquestra/catalogo';
import type { PlanoOrquestra } from '@/lib/orquestra/plano';
import { cn } from '@/lib/utils/cn';
import { CanvasOrquestra } from './CanvasOrquestra';

const LIMA = '#DDF247';

export interface AutomacaoResumo {
  readonly id: string;
  readonly nome: string;
  readonly descricao: string;
  readonly classe: Classe;
  readonly rotuloClasse: string;
  readonly agente: string;
  readonly responsaveis: readonly string[];
  readonly quando: string;
  readonly aprovacao: boolean;
}

const SISTEMAS = ['Todos', 'ZABATAINA', 'CODEFORGE', 'WIE-X'] as const;
const FILTROS: readonly {
  id: 'todas' | EstadoAccao | 'decididas';
  rotulo: string;
}[] = [
  { id: 'todas', rotulo: 'Todas' },
  { id: 'precisa_aprovacao', rotulo: 'Por aprovar' },
  { id: 'registada', rotulo: 'Registadas' },
  { id: 'decididas', rotulo: 'Decididas' },
];

function iniciais(papel: string) {
  return papel
    .split(/[\s&]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

function horaDe(iso: string) {
  return new Date(iso).toLocaleTimeString('pt-PT', {
    timeZone: 'Africa/Maputo',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * ORQ-WS-01 — Workspace dos agentes: agenda do dia no topo, números grandes,
 * os 56 agentes em cartões, as tarefas do dia e, à direita, o painel escuro
 * da orquestra (o líder cria subagentes e liga automações n8n). Nada corre
 * sem uma pessoa decidir.
 */
export function WorkspaceAgentes({
  agentes,
  accoes,
  automacoes,
  motor,
  n8n,
  hoje,
  podePlanear,
  podeLigar,
  planear,
  preparar,
}: {
  agentes: readonly AgenteResumo[];
  accoes: readonly AccaoAgente[] | null;
  automacoes: readonly AutomacaoResumo[];
  motor: string | null;
  n8n: boolean;
  hoje: string;
  podePlanear: boolean;
  podeLigar: boolean;
  planear: (entrada: unknown) => Promise<RespostaPlaneamento>;
  preparar: (entrada: unknown) => Promise<RespostaAutomacao>;
}) {
  const [sistema, setSistema] = useState<(typeof SISTEMAS)[number]>('Todos');
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]['id']>('todas');
  const [lider, setLider] = useState('AG-01');
  const [objectivo, setObjectivo] = useState('');
  const [plano, setPlano] = useState<PlanoOrquestra | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [aCorrer, iniciar] = useTransition();
  const caixa = useRef<HTMLTextAreaElement>(null);

  const lista = useMemo(() => accoes ?? [], [accoes]);
  const totais = {
    propostas: lista.length,
    aprovadas: lista.filter((a) => a.estado === 'aprovada').length,
    porAprovar: lista.filter((a) => a.estado === 'precisa_aprovacao').length,
  };
  const deHoje = lista.filter((a) => a.criadaEm.slice(0, 10) === hoje);
  const carga = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of lista) m.set(a.agente, (m.get(a.agente) ?? 0) + 1);
    return m;
  }, [lista]);
  const visiveis = agentes.filter(
    (a) =>
      (sistema === 'Todos' || a.sistema === sistema) &&
      (!busca.trim() || `${a.id} ${a.papel} ${a.objectivo}`.toLowerCase().includes(busca.trim().toLowerCase())),
  );
  const tarefas = lista.filter((a) =>
    filtro === 'todas' ? true : filtro === 'decididas' ? a.estado === 'aprovada' || a.estado === 'recusada' : a.estado === filtro,
  );

  function nova(id?: string) {
    if (id) setLider(id);
    caixa.current?.focus();
    caixa.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function correr() {
    setErro(null);
    setAviso(null);
    iniciar(async () => {
      const r = await planear({ objectivo, lider });
      if (!r.ok) {
        setErro(r.erro);
        return;
      }
      setPlano(r.plano);
      setAviso(
        [r.aviso, r.registadas ? `${r.registadas} subagentes registados como tarefas na Central.` : null, ...r.plano.avisos].filter(Boolean).join(' ') || null,
      );
    });
  }

  return (
    <div className="text-[#0b0a09]">
      {/* Agenda do dia dos agentes */}
      <div className="flex items-center gap-2 overflow-hidden rounded-full bg-[#0b0a09] p-1.5 text-white">
        <span className="hidden shrink-0 pl-4 text-sm sm:inline">Agenda dos agentes</span>
        <span className="hidden shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-3 py-2 text-xs sm:inline-flex">
          {hoje.split('-').reverse().join('/')}
        </span>
        <div className="relative h-11 min-w-0 flex-1 overflow-hidden rounded-full" style={{ background: LIMA }}>
          <div className="absolute inset-y-0 left-3 right-3">
            {deHoje.length === 0 ? (
              <span className="absolute inset-0 grid place-items-center text-xs text-[#0b0a09]">Sem trabalho dos agentes hoje — comece uma orquestra</span>
            ) : (
              deHoje.slice(0, 12).map((a) => {
                const [h, m] = horaDe(a.criadaEm).split(':').map(Number);
                const pos = Math.min(Math.max(((h! + m! / 60 - 7) / 13) * 100, 0), 100);
                return (
                  <span
                    key={a.id}
                    title={`${horaDe(a.criadaEm)} · ${a.agente} · ${a.titulo}`}
                    className={cn(
                      'absolute top-1/2 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-[10px] font-medium ring-2',
                      a.estado === 'precisa_aprovacao' ? 'bg-[#0b0a09] text-white ring-[#DDF247]' : 'bg-white text-[#0b0a09] ring-[#DDF247]',
                    )}
                    style={{ left: `${pos}%` }}
                  >
                    {a.agente.replace('AG-', '')}
                  </span>
                );
              })
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => nova()}
          aria-label="Nova orquestração"
          className="grid size-11 shrink-0 place-items-center rounded-full border border-white/25"
        >
          <ArrowUpRight className="size-4" />
        </button>
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          {/* Título e números */}
          <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
            <h1 className="text-[clamp(2.5rem,1.6rem+3vw,4rem)] leading-none font-medium tracking-[-0.045em] uppercase">
              W
              <span className="relative inline-block">
                o
                <span aria-hidden className="absolute inset-[22%] rounded-full" style={{ background: LIMA }} />
              </span>
              rkspace
            </h1>
            <button
              type="button"
              onClick={() => nova()}
              className="inline-flex min-h-11 items-center gap-3 rounded-full bg-[#0b0a09] py-1.5 pr-5 pl-1.5 text-sm text-white"
            >
              <span className="grid size-8 place-items-center rounded-full bg-white/15">
                <Plus className="size-4" />
              </span>
              Nova orquestração
            </button>
            <dl className="flex flex-wrap gap-x-10 gap-y-3 xl:ml-auto">
              {[
                {
                  r: 'propostas',
                  v: totais.propostas,
                  d: deHoje.length,
                  cor: LIMA,
                },
                { r: 'aprovadas', v: totais.aprovadas, d: null, cor: LIMA },
                {
                  r: 'por aprovar',
                  v: totais.porAprovar,
                  d: null,
                  cor: '#f6b1a6',
                },
              ].map((k) => (
                <div key={k.r} className="flex items-end gap-2">
                  <dd className="text-5xl leading-none tabular-nums tracking-[-0.04em]">{accoes ? k.v : '—'}</dd>
                  <dt className="pb-1 text-sm text-[#5e5d59]">
                    {k.d ? (
                      <span className="mb-0.5 block w-fit rounded-full px-1.5 text-[10px] text-[#0b0a09]" style={{ background: k.cor }}>
                        +{k.d} hoje
                      </span>
                    ) : null}
                    {k.r}
                  </dt>
                </div>
              ))}
            </dl>
          </div>

          {/* Agentes */}
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <h2 className="text-xl tracking-[-0.02em]">Agentes</h2>
            <span className="text-sm underline underline-offset-4">{visiveis.length} agentes</span>
            <label className="relative ml-1">
              <span className="sr-only">Pesquisar agentes</span>
              <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#5e5d59]" />
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Pesquisar"
                className="min-h-10 w-36 rounded-full border border-[#d9d8d2] bg-white/70 pr-3 pl-8 text-sm"
              />
            </label>
            {SISTEMAS.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={sistema === s}
                onClick={() => setSistema(s)}
                className={cn('min-h-10 rounded-full border px-4 text-xs', sistema === s ? 'border-white bg-white shadow-sm' : 'border-[#d9d8d2]')}
              >
                {s}
              </button>
            ))}
          </div>
          <ul className="-mx-1 mt-4 flex snap-x gap-3 overflow-x-auto px-1 pb-3">
            {visiveis.map((a) => {
              const n = carga.get(a.id) ?? 0;
              const dono = automacoes.filter((x) => x.agente === a.id || x.responsaveis.includes(a.id)).length;
              return (
                <li key={a.id} className="relative w-60 shrink-0 snap-start rounded-[24px] bg-white p-4 shadow-[0_1px_0_#0000000d]">
                  <span aria-hidden className="absolute -top-px -right-px size-14 rounded-bl-[22px] bg-[#e9e8e3]" />
                  <button
                    type="button"
                    onClick={() => nova(a.id)}
                    aria-label={`Orquestrar com ${a.id}`}
                    className="absolute top-1.5 right-1.5 grid size-10 place-items-center rounded-full bg-white shadow-sm"
                  >
                    <ArrowUpRight className="size-4" />
                  </button>
                  <span aria-hidden className="grid size-11 place-items-center rounded-full bg-[#0b0a09] text-xs font-medium text-white">
                    {iniciais(a.papel)}
                  </span>
                  <p className="mt-3 truncate pr-6 text-[15px] tracking-[-0.01em]">{a.papel}</p>
                  <p className="text-[11px] text-[#5e5d59]">
                    {a.id} · {a.sistema}
                  </p>
                  <div className="mt-4 flex items-end justify-between gap-2">
                    <div>
                      <p className="text-[10px] text-[#5e5d59]">Automações</p>
                      <span className="mt-1 inline-block rounded-full border border-[#e2e1db] px-2.5 py-1 text-[11px]">{dono ? `${dono} n8n` : 'nenhuma'}</span>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-[#5e5d59]">Carga</p>
                      <span className="mt-1.5 flex gap-1" aria-label={`${n} propostas`}>
                        {[0, 1, 2, 3, 4].map((i) => (
                          <span
                            key={i}
                            className="size-2.5 rounded-full"
                            style={{
                              background: i < Math.min(n, 5) ? (i < 2 ? '#5fae6e' : i < 4 ? '#e8c547' : '#e0583a') : '#e6e5df',
                            }}
                          />
                        ))}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Tarefas do dia */}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <h2 className="text-xl tracking-[-0.02em]">Tarefas dos agentes</h2>
            <span className="text-sm underline underline-offset-4">{tarefas.length} tarefas</span>
            {FILTROS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filtro === f.id}
                onClick={() => setFiltro(f.id)}
                className={cn('min-h-10 rounded-full border px-4 text-xs', filtro === f.id ? 'border-white bg-white shadow-sm' : 'border-[#d9d8d2]')}
              >
                {f.rotulo}
              </button>
            ))}
          </div>
          {accoes === null ? (
            <p className="mt-4 text-sm text-[#5e5d59]">Não foi possível ler as tarefas dos agentes.</p>
          ) : tarefas.length === 0 ? (
            <p className="mt-4 rounded-[24px] border border-dashed border-[#cfcec8] p-6 text-sm text-[#5e5d59]">Ainda não há tarefas neste filtro.</p>
          ) : (
            <ul className="-mx-1 mt-4 flex snap-x gap-3 overflow-x-auto px-1 pb-3">
              {tarefas.slice(0, 12).map((t, i) => (
                <li
                  key={t.id}
                  className={cn('relative flex w-72 shrink-0 snap-start flex-col rounded-[26px] p-4', i === 0 ? 'text-[#0b0a09]' : 'bg-white')}
                  style={i === 0 ? { background: LIMA } : undefined}
                >
                  <div className="flex items-center gap-3">
                    <span aria-hidden className="grid size-10 place-items-center rounded-full bg-[#0b0a09] text-[11px] text-white">
                      {t.agente.replace('AG-', '')}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium">{agentes.find((a) => a.id === t.agente)?.papel ?? t.agente}</p>
                      <p className="text-[10px] opacity-70">{t.alvo?.startsWith('orquestra:') ? `Subagente de ${t.alvo.slice(10)}` : (t.alvo ?? 'Central')}</p>
                    </div>
                  </div>
                  <p className="mt-5 line-clamp-2 text-lg leading-snug tracking-[-0.02em]">{t.titulo}</p>
                  <p className="mt-1 text-[11px] opacity-70">
                    {new Date(t.criadaEm).toLocaleDateString('pt-PT', {
                      timeZone: 'Africa/Maputo',
                      day: '2-digit',
                      month: '2-digit',
                    })}{' '}
                    às {horaDe(t.criadaEm)}
                  </p>
                  <div className="mt-auto flex items-center gap-2 pt-5">
                    <span className={cn('flex-1 rounded-full px-3 py-2 text-xs', i === 0 ? 'bg-white/70' : 'bg-[#f1f0eb]')}>{ROTULO_ESTADO[t.estado]}</span>
                    <Link
                      href="/admin/agentes?s=aprovacoes#central"
                      className="grid size-9 place-items-center rounded-full bg-[#0b0a09] text-white"
                      aria-label="Abrir na Central"
                    >
                      <ArrowUpRight className="size-4" />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {plano ? <CanvasOrquestra plano={plano} /> : null}
        </div>

        {/* Painel escuro: a orquestra */}
        <aside id="orquestra" aria-labelledby="titulo-orquestra" className="h-fit rounded-[30px] bg-[#0b0a09] p-3 text-white xl:sticky xl:top-6">
          <div className="flex items-center gap-3 p-2">
            <span aria-hidden className="grid size-10 place-items-center rounded-full border border-white/15">
              <Network className="size-4" />
            </span>
            <h2 id="titulo-orquestra" className="text-2xl tracking-[-0.02em]">
              Orquestra
            </h2>
            <span className="ml-auto rounded-full border border-white/15 px-3 py-1 text-[10px] text-white/70">
              {motor ? `motor ${motor}` : 'motor desligado'}
            </span>
          </div>

          <div className="mt-2 rounded-[22px] bg-[#1a1a19] p-4">
            <label htmlFor="orq-lider" className="text-xs text-white/60">
              Agente líder
            </label>
            <select
              id="orq-lider"
              value={lider}
              onChange={(e) => setLider(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-full border border-white/15 bg-[#0b0a09] px-3 text-sm"
            >
              {agentes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.id} — {a.papel}
                </option>
              ))}
            </select>
            <label htmlFor="orq-objectivo" className="mt-3 block text-xs text-white/60">
              Objectivo
            </label>
            <textarea
              id="orq-objectivo"
              ref={caixa}
              value={objectivo}
              onChange={(e) => setObjectivo(e.target.value)}
              rows={4}
              maxLength={1200}
              placeholder="Ex.: Fechar 3 contratos de diagnóstico com empresas de logística até ao fim do trimestre."
              className="mt-1 w-full rounded-[16px] border border-white/15 bg-[#0b0a09] p-3 text-sm placeholder:text-white/35"
            />
            <button
              type="button"
              onClick={correr}
              disabled={!podePlanear || aCorrer || objectivo.trim().length < 10}
              className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-medium text-[#0b0a09] disabled:opacity-50"
              style={{ background: LIMA }}
            >
              <Sparkles className="size-4" />
              {aCorrer ? 'O líder está a planear… (até 2 min)' : 'Criar subagentes'}
            </button>
            {!podePlanear ? <p className="mt-2 text-[11px] text-white/55">Só administração e comercial podem orquestrar.</p> : null}
            {erro ? (
              <p role="alert" className="mt-3 rounded-xl bg-[#3a1512] p-3 text-xs text-[#ffb4a8]">
                {erro}
              </p>
            ) : null}
            {aviso ? <p className="mt-3 text-[11px] text-white/60">{aviso}</p> : null}
          </div>

          {plano ? (
            <div className="mt-3 space-y-3">
              <div className="rounded-[22px] bg-[#1a1a19] p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm">Meta</p>
                  <button
                    type="button"
                    onClick={() => setPlano(null)}
                    aria-label="Fechar o plano"
                    className="grid size-8 place-items-center rounded-full border border-white/15"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
                <p className="mt-2 text-sm text-white/85">{plano.meta}</p>
                <p className="mt-2 text-xs text-white/55">{plano.resumo}</p>
              </div>
              <ol className="relative space-y-3 pl-7">
                <span aria-hidden className="absolute top-2 bottom-2 left-[11px] w-px bg-white/15" />
                {plano.subagentes.map((s) => (
                  <li key={s.id} className="relative rounded-[22px] bg-[#1a1a19] p-4">
                    <span
                      aria-hidden
                      className="absolute top-4 -left-7 grid size-6 place-items-center rounded-full text-[10px] font-medium text-[#0b0a09]"
                      style={{ background: s.nivel === 0 ? LIMA : '#7fd6c9' }}
                    >
                      {s.id.slice(1)}
                    </span>
                    <p className="text-[11px] text-white/50">
                      {s.agente} · {s.papel}
                      {s.depende.length ? ` · depois de ${s.depende.join(', ')}` : ''}
                    </p>
                    <p className="mt-1 text-sm">{s.nome}</p>
                    <p className="mt-1 text-xs text-white/65">{s.tarefa}</p>
                    <p className="mt-2 text-[11px] text-white/45">Entrega: {s.entrega}</p>
                    {s.automacao ? (
                      <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px]">
                        <Workflow className="size-3" /> n8n · {s.automacao.nome}
                        {s.aprovacao ? ' · com aprovação' : ''}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ol>
              {plano.riscos.length ? (
                <div className="rounded-[22px] bg-[#1a1a19] p-4">
                  <p className="text-sm">Riscos</p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-white/65">
                    {plano.riscos.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="mt-3 rounded-[22px] bg-[#1a1a19] p-4 text-xs text-white/60">
              <p className="flex items-center gap-2 text-sm text-white">
                <Bot className="size-4" /> Como funciona
              </p>
              <ol className="mt-2 list-decimal space-y-1 pl-4">
                <li>O líder divide o objectivo em até 6 subagentes.</li>
                <li>Cada subagente é um dos 56 agentes, com tarefa, entrega e dependências.</li>
                <li>Quando serve, liga-se a uma automação n8n pronta.</li>
                <li>Tudo fica como proposta: uma pessoa aprova antes de correr.</li>
              </ol>
            </div>
          )}
        </aside>
      </div>

      <Automacoes automacoes={automacoes} n8n={n8n} podeLigar={podeLigar} preparar={preparar} />
    </div>
  );
}

function Automacoes({
  automacoes,
  n8n,
  podeLigar,
  preparar,
}: {
  automacoes: readonly AutomacaoResumo[];
  n8n: boolean;
  podeLigar: boolean;
  preparar: (entrada: unknown) => Promise<RespostaAutomacao>;
}) {
  const [estado, setEstado] = useState<Record<string, string>>({});
  const [aCorrer, iniciar] = useTransition();

  function ligar(id: string) {
    iniciar(async () => {
      const r = await preparar({ id });
      if (!r.ok) {
        setEstado((e) => ({ ...e, [id]: r.erro }));
        return;
      }
      if (r.modo === 'n8n') {
        setEstado((e) => ({
          ...e,
          [id]: `Criado no n8n (inactivo): ${r.url}`,
        }));
        return;
      }
      const blob = new Blob([JSON.stringify(r.workflow, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `agoramoz-${id}.n8n.json`;
      a.click();
      URL.revokeObjectURL(url);
      setEstado((e) => ({
        ...e,
        [id]: 'JSON descarregado: importe no n8n (Workflows → Import from file).',
      }));
    });
  }

  return (
    <section aria-labelledby="titulo-automacoes" className="mt-12">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="titulo-automacoes" className="text-xl tracking-[-0.02em]">
          Automações n8n prontas
        </h2>
        <span className="rounded-full border border-[#d9d8d2] px-3 py-1 text-[11px] text-[#5e5d59]">
          {n8n ? 'n8n ligado: cria os fluxos inactivos' : 'n8n por ligar: modo simulado (descarrega o JSON)'}
        </span>
      </div>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {automacoes.map((a) => (
          <li key={a.id} className="flex flex-col rounded-[24px] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <span aria-hidden className="grid size-10 place-items-center rounded-2xl bg-[#0b0a09] text-white">
                <Workflow className="size-4" />
              </span>
              <span className={cn('rounded-full px-2.5 py-1 text-[10px]', a.aprovacao ? 'bg-[#fbe3de] text-[#8a2a1c]' : 'bg-[#e6f4e9] text-[#1f6b33]')}>
                {a.rotuloClasse}
              </span>
            </div>
            <p className="mt-3 text-[15px] tracking-[-0.01em]">{a.nome}</p>
            <p className="mt-1 text-xs text-[#5e5d59]">{a.descricao}</p>
            <p className="mt-3 text-[11px] text-[#5e5d59]">
              {a.quando} · agente {a.agente} · com {a.responsaveis.join(', ')}
            </p>
            <div className="mt-auto pt-4">
              <button
                type="button"
                disabled={!podeLigar || aCorrer}
                onClick={() => ligar(a.id)}
                className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#0b0a09] px-4 text-xs text-white disabled:opacity-40"
              >
                {n8n ? <Workflow className="size-3.5" /> : <Download className="size-3.5" />}
                {n8n ? 'Criar no n8n' : 'Descarregar fluxo n8n'}
              </button>
              {!podeLigar ? <p className="mt-2 text-[11px] text-[#5e5d59]">Só um administrador liga automações.</p> : null}
              {estado[a.id] ? (
                <p role="status" className="mt-2 text-[11px] break-words text-[#3a3936]">
                  {estado[a.id]}
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
