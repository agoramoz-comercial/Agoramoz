import { coropletico, mapaMocambique } from '@/lib/mapas/mapas';

/**
 * Mapas da consola (SVG do servidor, sem JavaScript no cliente). Escala azul
 * sequencial; cinzento = sem dados. Cada área tem <title> com o número real.
 */

const ESCALA = ['#e2e0da', '#cfe1f2', '#9ecae1', '#5aa0d0', '#2470b3', '#0b3c7a'] as const;
const fmt = (n: number) => n.toLocaleString('pt-PT');

function Legenda({ maximo, unidade }: { maximo: number; unidade: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-[color:var(--muted)]">
      <span>{unidade}:</span>
      <span className="inline-flex items-center gap-1">
        <i className="inline-block h-3 w-4 border border-[color:var(--border)]" style={{ background: ESCALA[0] }} /> sem dados
      </span>
      {ESCALA.slice(1).map((c, i) => (
        <i key={c} className="inline-block h-3 w-6" style={{ background: c }} title={`nível ${i + 1}`} />
      ))}
      <span>até {fmt(maximo)}</span>
    </div>
  );
}

export function MapaPaises({
  valores,
  regiao = 'mundo',
  titulo,
  unidade,
  fonte,
  topo = 8,
}: {
  valores: Readonly<Record<string, number>>;
  regiao?: 'mundo' | 'africa';
  titulo: string;
  unidade: string;
  fonte: string;
  topo?: number;
}) {
  const m = coropletico(valores, regiao);
  const ranking = m.areas.filter((a) => a.valor > 0).sort((a, b) => b.valor - a.valor);
  return (
    <figure className="grid gap-3 border border-[color:var(--border)] p-4">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-medium">{titulo}</span>
        <span className="text-xs text-[color:var(--muted)]">
          {fmt(m.total)} {unidade.toLowerCase()} · {ranking.length} {ranking.length === 1 ? 'país' : 'países'}
        </span>
      </figcaption>
      <div className="grid gap-4 lg:grid-cols-[1fr_16rem]">
        <svg viewBox={`0 0 ${m.largura} ${m.altura}`} role="img" aria-label={titulo} className="h-auto w-full">
          {m.contorno ? <path d={m.contorno} fill="none" stroke="var(--border)" strokeWidth={0.6} /> : null}
          {m.areas.map((a, i) => (
            <path key={`${a.iso2}${i}`} d={a.d} fill={ESCALA[a.nivel]} stroke="var(--surface, #fff)" strokeWidth={0.4}>
              <title>{`${a.nome}: ${a.valor ? fmt(a.valor) : 'sem dados'}`}</title>
            </path>
          ))}
        </svg>
        <ol className="grid content-start gap-1 text-sm">
          {ranking.slice(0, topo).map((a) => (
            <li key={a.iso2} className="grid grid-cols-[1fr_auto] items-center gap-2">
              <span className="truncate">{a.nome}</span>
              <span className="tabular-nums">{fmt(a.valor)}</span>
              <span className="col-span-2 h-1.5 bg-[color:var(--border)]">
                <span className="block h-full" style={{ width: `${(a.valor / m.maximo) * 100}%`, background: ESCALA[5] }} />
              </span>
            </li>
          ))}
          {ranking.length === 0 ? <li className="text-[color:var(--muted)]">Ainda sem dados.</li> : null}
        </ol>
      </div>
      <Legenda maximo={m.maximo} unidade={unidade} />
      <p className="text-xs text-[color:var(--muted)]">Fonte: {fonte}. Mapa: Natural Earth.</p>
    </figure>
  );
}

export function MapaCidadesMz({ porCidade, titulo, fonte }: { porCidade: readonly { cidade: string; n: number }[]; titulo: string; fonte: string }) {
  const m = mapaMocambique(porCidade);
  const total = porCidade.reduce((a, c) => a + c.n, 0);
  return (
    <figure className="grid gap-3 border border-[color:var(--border)] p-4">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-medium">{titulo}</span>
        <span className="text-xs text-[color:var(--muted)]">{fmt(total)} no total</span>
      </figcaption>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,18rem)_1fr]">
        <svg viewBox={`0 0 ${m.largura} ${m.altura}`} role="img" aria-label={titulo} className="h-auto w-full">
          <path d={m.vizinhos} fill={ESCALA[0]} opacity={0.5} stroke="var(--surface, #fff)" strokeWidth={0.6} />
          <path d={m.pais} fill={ESCALA[1]} stroke={ESCALA[4]} strokeWidth={0.8} />
          {m.bolhas.map((b) => (
            <circle key={b.cidade} cx={b.x} cy={b.y} r={b.r} fill={ESCALA[4]} fillOpacity={0.7} stroke="#fff" strokeWidth={1}>
              <title>{`${b.cidade}: ${fmt(b.n)}`}</title>
            </circle>
          ))}
        </svg>
        <ol className="grid content-start gap-1 text-sm">
          {[...m.bolhas, ...m.semPonto].slice(0, 12).map((c) => (
            <li key={c.cidade} className="flex justify-between gap-2">
              <span>{c.cidade}</span>
              <span className="tabular-nums">{fmt(c.n)}</span>
            </li>
          ))}
          {m.semPonto.length ? <li className="text-xs text-[color:var(--muted)]">Algumas cidades não têm ponto no mapa; contam na lista.</li> : null}
        </ol>
      </div>
      <p className="text-xs text-[color:var(--muted)]">Fonte: {fonte}. Mapa: Natural Earth.</p>
    </figure>
  );
}
