import Link from 'next/link';
import { AlertTriangle, ArrowUpRight, Clock, FileText, Handshake, Hourglass } from 'lucide-react';
import { FASE_OPORTUNIDADE, type FaseOportunidade } from '@/lib/admin/labels';
import type { ReuniaoProxima } from '@/lib/crm/leitura';
import { PESO_FASE, type Mesa } from '@/lib/crm/mesa';
import { formatarValor } from '@/lib/crm/modelo';

const LIMA = '#DDF247';
const nome = (o: { organizacao: { nome: string } | null; contacto: { nome: string } | null }) => o.organizacao?.nome ?? o.contacto?.nome ?? 'Oportunidade';
const quando = (iso: string) =>
  new Date(iso).toLocaleString('pt-PT', { timeZone: 'Africa/Maputo', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const pct = (v: number | null) => (v === null ? '—' : `${Math.round(v * 100)}%`);

/**
 * MESA-01 — A mesa comercial: previsão ponderada, funil por fase, o que está
 * parado, as próximas acções, as reuniões e as propostas a seguir.
 */
export function MesaComercial({ mesa, reunioes, ambito }: { mesa: Mesa; reunioes: readonly ReuniaoProxima[]; ambito: string }) {
  const maxFase = Math.max(...mesa.porFase.map((f) => f.n), 1);
  return (
    <section aria-labelledby="mesa" className="rounded-[34px] bg-[#e7e6e0] p-4 text-[#0b0a09] sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] text-[#5e5d59]">{ambito}</p>
          <h2 id="mesa" className="text-3xl tracking-[-0.03em]">
            Mesa comercial
          </h2>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Link href="/admin/oportunidades" className="inline-flex min-h-10 items-center rounded-full bg-white px-4 text-xs">
            Pipeline
          </Link>
          <Link href="/admin/propostas/ia" className="inline-flex min-h-10 items-center rounded-full bg-[#0b0a09] px-4 text-xs text-white">
            Criar proposta com IA
          </Link>
          <Link href="/admin/agenda" className="inline-flex min-h-10 items-center rounded-full bg-white px-4 text-xs">
            Reuniões
          </Link>
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-[22px] bg-white p-4">
          <dt className="text-[11px] text-[#5e5d59]">Oportunidades abertas</dt>
          <dd className="mt-2 text-4xl tabular-nums tracking-[-0.04em]">{mesa.abertas}</dd>
          {mesa.semValor ? <p className="mt-1 text-[11px] text-[#8a2a1c]">{mesa.semValor} sem valor</p> : null}
        </div>
        <div className="rounded-[22px] p-4" style={{ background: LIMA }}>
          <dt className="text-[11px]">Previsão ponderada</dt>
          <dd className="mt-2 space-y-0.5">
            {mesa.porMoeda.length ? (
              mesa.porMoeda.map((m) => (
                <span key={m.moeda} className="block text-xl tabular-nums tracking-[-0.03em]">
                  {formatarValor(m.ponderado, m.moeda)}
                </span>
              ))
            ) : (
              <span className="block text-xl">—</span>
            )}
          </dd>
          <p className="mt-1 text-[10px] opacity-70">Pesos por fase: pressuposto, não medição</p>
        </div>
        <div className="rounded-[22px] bg-white p-4">
          <dt className="text-[11px] text-[#5e5d59]">Taxa de ganho</dt>
          <dd className="mt-2 text-4xl tabular-nums tracking-[-0.04em]">{pct(mesa.taxaGanho)}</dd>
          <p className="mt-1 text-[11px] text-[#5e5d59]">ganhas ÷ fechadas</p>
        </div>
        <div className="rounded-[22px] bg-[#0b0a09] p-4 text-white">
          <dt className="text-[11px] text-white/60">Propostas aceites</dt>
          <dd className="mt-2 text-4xl tabular-nums tracking-[-0.04em]">{pct(mesa.propostas.taxaAceite)}</dd>
          <p className="mt-1 text-[11px] text-white/60">
            {mesa.propostas.enviada} enviadas · {mesa.propostas.rascunho} rascunhos
          </p>
        </div>
      </dl>

      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        <div className="rounded-[22px] bg-white p-4">
          <p className="text-sm">Funil por fase</p>
          <ul className="mt-3 space-y-2.5">
            {mesa.porFase.map((f) => (
              <li key={f.fase}>
                <div className="flex justify-between text-xs">
                  <span>
                    {FASE_OPORTUNIDADE[f.fase as FaseOportunidade]?.texto ?? f.fase}
                    <span className="ml-1 text-[#5e5d59]">· peso {Math.round((PESO_FASE[f.fase] ?? 0) * 100)}%</span>
                  </span>
                  <span className="tabular-nums">{f.n}</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-[#efeee8]">
                  <div className="h-2 rounded-full bg-[#0b0a09]" style={{ width: `${(f.n / maxFase) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-[22px] bg-white p-4">
          <p className="flex items-center gap-2 text-sm">
            <Clock className="size-4" /> Próximas acções
          </p>
          {mesa.proximas.length ? (
            <ul className="mt-3 space-y-1.5">
              {mesa.proximas.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/admin/oportunidades/${o.id}`}
                    className="flex items-center gap-2 rounded-full bg-[#f4f3ef] py-1.5 pr-3 pl-3 text-xs hover:bg-[#ebeae4]"
                  >
                    <span className="min-w-0 flex-1 truncate">{o.proxima_accao || nome(o)}</span>
                    <span className="shrink-0 text-[#5e5d59]">{quando(o.next_action_at!)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs text-[#5e5d59]">Nenhuma acção marcada. Cada oportunidade aberta devia ter a próxima.</p>
          )}
        </div>

        <div className="rounded-[22px] bg-white p-4">
          <p className="flex items-center gap-2 text-sm">
            <Handshake className="size-4" /> Reuniões (7 dias)
          </p>
          {reunioes.length ? (
            <ul className="mt-3 space-y-1.5">
              {reunioes.slice(0, 6).map((r) => (
                <li key={r.id} className="flex items-center gap-2 rounded-full bg-[#8a8984] py-1.5 pr-3 pl-3 text-xs text-white">
                  <span className="min-w-0 flex-1 truncate">{r.oportunidade?.nome ?? r.tipo ?? 'Reunião'}</span>
                  <span className="shrink-0 opacity-80">{quando(r.inicio)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs text-[#5e5d59]">Sem reuniões marcadas nos próximos 7 dias.</p>
          )}
        </div>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div className="rounded-[22px] bg-white p-4">
          <p className="flex items-center gap-2 text-sm">
            <AlertTriangle className="size-4 text-[#b42318]" /> Paradas há mais de 14 dias
          </p>
          {mesa.paradas.length ? (
            <ul className="mt-3 space-y-1.5">
              {mesa.paradas.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/oportunidades/${o.id}`} className="flex items-center gap-2 rounded-full bg-[#fbeeeb] py-1.5 pr-2 pl-3 text-xs">
                    <span className="min-w-0 flex-1 truncate">{nome(o)}</span>
                    <span className="shrink-0 text-[#5e5d59]">{FASE_OPORTUNIDADE[o.stage as FaseOportunidade]?.texto ?? o.stage}</span>
                    <ArrowUpRight className="size-3.5 shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs text-[#5e5d59]">Nada parado. Bom ritmo.</p>
          )}
        </div>
        <div className="rounded-[22px] bg-white p-4">
          <p className="flex items-center gap-2 text-sm">
            <Hourglass className="size-4" /> Propostas à espera de resposta (3+ dias)
          </p>
          {mesa.propostas.aEsperar.length ? (
            <ul className="mt-3 space-y-1.5">
              {mesa.propostas.aEsperar.map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/propostas/${p.id}`} className="flex items-center gap-2 rounded-full bg-[#f4f3ef] py-1.5 pr-2 pl-3 text-xs">
                    <FileText className="size-3.5 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">
                      {p.cliente} · {p.projeto}
                    </span>
                    <span className="shrink-0 rounded-full px-2 py-0.5 text-[10px]" style={{ background: LIMA }}>
                      há {p.dias} dias
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs text-[#5e5d59]">Nenhuma proposta enviada há mais de 3 dias sem resposta.</p>
          )}
        </div>
      </div>
    </section>
  );
}
