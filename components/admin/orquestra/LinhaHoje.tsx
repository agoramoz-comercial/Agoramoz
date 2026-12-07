import Link from 'next/link';
import { ArrowUpRight, CalendarDays, CircleAlert, Handshake, Plus, Sparkles } from 'lucide-react';
import type { DiaLinha } from '@/lib/admin/linha-hoje';
import { cn } from '@/lib/utils/cn';

/**
 * HOJE-LINHA-01 — O topo do dashboard geral: moldura com separadores, os
 * sinais vitais do dia num só friso e a semana como linha do tempo com
 * cartões ligados. Por baixo, a doca com o funil dos últimos 30 dias.
 */

export const LIMA = '#DDF247';

const SEPARADORES = [
  { texto: 'Pipeline', href: '/admin/oportunidades' },
  { texto: 'Agenda', href: '/admin/agenda' },
  { texto: 'Agentes', href: '/admin/agentes' },
  { texto: 'Propostas', href: '/admin/propostas' },
  { texto: 'Painel', href: '/admin/painel' },
] as const;

function hora(iso: string) {
  return iso
    ? new Date(iso).toLocaleTimeString('pt-PT', {
        timeZone: 'Africa/Maputo',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
}

export function LinhaHoje({
  nome,
  papel,
  data,
  sinais,
  dias,
  funil,
}: {
  nome: string;
  papel: string;
  data: string;
  sinais: readonly {
    rotulo: string;
    valor: number;
    unidade?: string;
    alerta?: boolean;
  }[];
  dias: readonly DiaLinha[];
  funil: readonly { rotulo: string; valor: number }[] | null;
}) {
  const iniciais = nome
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
  const atrasadas = sinais.find((s) => s.alerta)?.valor ?? 0;
  const foco = atrasadas ? `${atrasadas} ${atrasadas === 1 ? 'acção atrasada' : 'acções atrasadas'}` : 'Tudo em dia';

  return (
    <section aria-labelledby="linha-hoje" className="mb-10 rounded-[34px] bg-[#5e5d59] p-2 sm:p-2.5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-2 rounded-t-[26px] bg-[#e7e6e0] py-3 pr-8 pl-3">
          <span aria-hidden className="grid size-10 place-items-center rounded-full bg-white text-[#0b0a09]">
            <CalendarDays className="size-4" />
          </span>
          <h2 id="linha-hoje" className="text-2xl font-medium tracking-[-0.03em] text-[#0b0a09] sm:text-3xl">
            Hoje
          </h2>
        </div>
        <nav aria-label="Áreas" className="flex flex-wrap gap-1.5 pb-2">
          {SEPARADORES.map((s, i) => (
            <Link
              key={s.href}
              href={s.href}
              className={cn(
                'inline-flex min-h-10 items-center rounded-full px-4 text-[13px] transition-colors',
                i === 0 ? 'bg-white text-[#0b0a09]' : 'bg-[#e7e6e0]/85 text-[#0b0a09] hover:bg-white',
              )}
            >
              {s.texto}
            </Link>
          ))}
        </nav>
      </div>

      <div className="rounded-[26px] rounded-tl-none bg-[#e7e6e0] p-4 text-[#0b0a09] sm:p-6">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,15rem)_1fr] lg:items-center">
          <div className="flex items-center gap-4 rounded-[22px] bg-[#f1f0eb] p-4">
            <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[#0b0a09] text-lg font-medium text-[#efe8da]">
              {iniciais || '·'}
            </span>
            <div className="min-w-0">
              <p className="text-[11px] text-[#5e5d59] capitalize">{papel}</p>
              <p className="truncate text-sm font-medium">{nome}</p>
              <p className="mt-1 text-[11px] text-[#5e5d59] first-letter:uppercase">{data}</p>
            </div>
          </div>
          <div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 xl:grid-cols-6">
              <div className="col-span-2 sm:col-span-3 xl:col-span-2">
                <dt className="text-[11px] text-[#5e5d59]">Foco</dt>
                <dd className="mt-1 text-2xl tracking-[-0.03em]">{foco}</dd>
              </div>
              {sinais.map((s) => (
                <div key={s.rotulo}>
                  <dt className="text-[11px] text-[#5e5d59]">{s.rotulo}</dt>
                  <dd className={cn('mt-1 text-2xl tabular-nums tracking-[-0.03em]', s.alerta && s.valor ? 'text-[#b42318]' : '')}>
                    {s.valor}
                    {s.unidade ? <span className="ml-1 text-xs text-[#5e5d59]">{s.unidade}</span> : null}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {[
                { t: 'Minha fila', h: '/admin/oportunidades?vista=minhas' },
                { t: 'Sem dono', h: '/admin/oportunidades?vista=sem-dono' },
                { t: 'Atrasadas', h: '/admin/oportunidades?vista=atrasadas' },
                { t: 'Diagnósticos', h: '/admin/diagnosticos' },
                { t: 'Orquestra', h: '/admin/agentes#orquestra' },
              ].map((c, i) => (
                <Link
                  key={c.h}
                  href={c.h}
                  className={cn(
                    'inline-flex min-h-9 items-center rounded-full px-4 text-xs',
                    i < 3 ? 'bg-white' : 'bg-[#dcdbd4] text-[#3a3936] hover:bg-white',
                  )}
                >
                  {c.t}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* A semana: linha com marcadores e cartões ligados. */}
        <div className="relative mt-8 -mx-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
          <ol className="relative flex min-w-max gap-4">
            <span
              aria-hidden
              className="pointer-events-none absolute top-5 right-0 left-0 h-px"
              style={{
                background: 'linear-gradient(90deg,#e0583a 0%,#c9c27a 45%,#5fae6e 100%)',
              }}
            />
            {dias.map((d) => (
              <li key={d.dia} className="relative w-[15.5rem] shrink-0">
                <span
                  aria-hidden
                  className={cn('relative z-10 grid size-10 place-items-center rounded-full', d.hoje ? 'text-[#0b0a09]' : 'bg-[#f1f0eb] text-[#5e5d59]')}
                  style={d.hoje ? { background: LIMA, boxShadow: `0 0 0 6px ${LIMA}55` } : undefined}
                >
                  <CalendarDays className="size-4" />
                </span>
                <span aria-hidden className="absolute top-10 left-5 h-6 w-px bg-[#bdbcb5]" />
                <p className="mt-6 text-base tracking-[-0.02em] capitalize">{d.rotulo}</p>
                <p className="text-[11px] text-[#5e5d59]">{d.semana}</p>
                <div className="mt-3 space-y-2">
                  {d.eventos.length === 0 ? (
                    <p className="rounded-[18px] border border-dashed border-[#c9c8c1] px-4 py-3 text-xs text-[#5e5d59]">Sem nada marcado</p>
                  ) : (
                    d.eventos.slice(0, 4).map((e, i) => (
                      <Link
                        key={`${e.tipo}-${e.href}-${i}`}
                        href={e.href}
                        className={cn(
                          'group flex items-center gap-3 rounded-full py-1.5 pr-4 pl-1.5 text-xs transition-colors',
                          e.tipo === 'reuniao'
                            ? 'bg-[#8a8984] text-white hover:bg-[#6f6e69]'
                            : e.tipo === 'atrasada'
                              ? 'bg-white text-[#0b0a09] ring-1 ring-[#e0583a]/50'
                              : 'bg-white text-[#0b0a09] hover:bg-[#f7f6f2]',
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            'grid size-8 shrink-0 place-items-center rounded-full',
                            e.tipo === 'reuniao' ? 'bg-white text-[#0b0a09]' : 'bg-[#efeee8]',
                          )}
                        >
                          {e.tipo === 'reuniao' ? (
                            <Handshake className="size-3.5" />
                          ) : e.tipo === 'atrasada' ? (
                            <CircleAlert className="size-3.5 text-[#b42318]" />
                          ) : (
                            <Sparkles className="size-3.5" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{e.titulo}</span>
                        <span className="shrink-0 tabular-nums opacity-70">{e.tipo === 'atrasada' ? 'atrasada' : hora(e.quando)}</span>
                      </Link>
                    ))
                  )}
                  {d.eventos.length > 4 ? <p className="pl-3 text-[11px] text-[#5e5d59]">+{d.eventos.length - 4} neste dia</p> : null}
                </div>
              </li>
            ))}
            <li className="flex w-14 shrink-0 items-start">
              <Link href="/admin/agenda" aria-label="Abrir a agenda" className="grid size-10 place-items-center rounded-full bg-[#0b0a09] text-white">
                <Plus className="size-4" />
              </Link>
            </li>
          </ol>
        </div>

        {funil ? (
          <div className="mt-6 flex items-center gap-2 overflow-x-auto rounded-full bg-white p-1.5">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-[#0b0a09] text-white">
              <ArrowUpRight className="size-4" />
            </span>
            <span className="shrink-0 pr-2 text-[11px] leading-tight text-[#5e5d59]">
              Funil
              <br />
              30 dias
            </span>
            {funil.map((f, i) => (
              <span
                key={f.rotulo}
                className={cn(
                  'inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-xs',
                  i === funil.length - 1 ? 'bg-[#0b0a09] text-white' : 'bg-[#f1f0eb]',
                )}
              >
                {f.rotulo}
                <span
                  className="grid min-w-6 place-items-center rounded-full px-1.5 text-[11px] font-medium tabular-nums text-[#0b0a09]"
                  style={{ background: LIMA }}
                >
                  {f.valor}
                </span>
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
