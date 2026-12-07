import { MapaPaises } from '@/components/admin/mapas/Mapas';
import type { Fonte } from '@/lib/admin/agentes-studio';
import type { Relatorio } from '@/lib/admin/relatorio-agente';

/**
 * REL-02 — O relatório de um agente, ao estilo de um estudo de mercado:
 * conclusão em título, números-chave com etiqueta de verdade, gráfico de
 * barras, tabela, mapa por país e fontes numeradas. Só mostra o que veio.
 */

const AZUL = '#0b3c7a';
const AZUL_2 = '#2470b3';
const ETIQ: Record<string, { t: string; c: string }> = {
  VERIFIED: { t: 'Verificado', c: 'bg-[#0b3c7a] text-white' },
  ESTIMATE: { t: 'Estimativa', c: 'border border-[#2470b3] text-[#2470b3]' },
  ASSUMPTION: { t: 'Pressuposto', c: 'border border-[color:var(--border)] text-[color:var(--muted)]' },
  HYPOTHESIS: { t: 'Hipótese', c: 'border border-[color:var(--border)] text-[color:var(--muted)]' },
  UNKNOWN: { t: 'Por confirmar', c: 'border border-[color:var(--color-signal-700)] text-[color:var(--color-signal-700)]' },
};
const fmt = (v: number | string) => (typeof v === 'number' ? v.toLocaleString('pt-PT', { maximumFractionDigits: 2 }) : v);

function Barras({ g }: { g: NonNullable<Relatorio['grafico']> }) {
  const max = Math.max(...g.series.map((s) => Math.abs(s.valor)), 1);
  const alt = 30;
  const larg = 640;
  const esq = 170;
  return (
    <figure className="grid gap-2 border border-[color:var(--border)] p-4 break-inside-avoid">
      <figcaption className="font-medium">{g.titulo}</figcaption>
      <svg viewBox={`0 0 ${larg} ${g.series.length * alt + 8}`} role="img" aria-label={g.titulo} className="h-auto w-full">
        {g.series.map((s, i) => {
          const w = ((larg - esq - 70) * Math.abs(s.valor)) / max;
          const y = i * alt + 4;
          return (
            <g key={s.rotulo}>
              <text x={esq - 8} y={y + 17} textAnchor="end" fontSize={12} fill="currentColor">
                {s.rotulo.length > 26 ? `${s.rotulo.slice(0, 25)}…` : s.rotulo}
              </text>
              <rect x={esq} y={y + 4} width={Math.max(2, w)} height={alt - 10} rx={2} fill={i === 0 ? AZUL : AZUL_2} />
              <text x={esq + w + 6} y={y + 17} fontSize={12} fill="currentColor" className="tabular-nums">
                {fmt(s.valor)}
                {g.unidade ? ` ${g.unidade}` : ''}
              </text>
            </g>
          );
        })}
      </svg>
      {g.fonte ? <p className="text-xs text-[color:var(--muted)]">Fonte: {g.fonte}</p> : null}
    </figure>
  );
}

export function RelatorioAgente({
  agente,
  pergunta,
  resposta,
  relatorio: r,
  fontes,
  criado,
}: {
  agente: string;
  pergunta: string;
  resposta: string;
  relatorio: Relatorio | null;
  fontes: Fonte[];
  criado: string;
}) {
  const todasFontes = [...(r?.fontes ?? []), ...fontes.map((f) => ({ titulo: f.titulo, url: f.url }))];
  return (
    <article className="mx-auto grid max-w-5xl gap-8 print:max-w-none print:gap-5">
      <header className="grid gap-3 border-b-4 pb-6" style={{ borderColor: AZUL }}>
        <p className="text-xs tracking-[0.16em] uppercase text-[color:var(--muted)]">
          Relatório · agente {agente} · {new Date(criado).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
        <h1 className="text-[clamp(1.8rem,1.2rem+2.4vw,3rem)] leading-[1.05] font-medium tracking-[-0.03em]">{r?.titulo ?? 'Resposta do agente'}</h1>
        <p className="text-sm text-[color:var(--muted)]">Pergunta: {pergunta}</p>
      </header>

      {r?.kpis.length ? (
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {r.kpis.map((k) => (
            <div key={k.rotulo} className="grid content-start gap-1 border-t-2 pt-3" style={{ borderColor: AZUL_2 }}>
              <dd className="text-3xl font-medium tabular-nums" style={{ color: AZUL }}>
                {fmt(k.valor)}
                {k.unidade ? <span className="ms-1 text-base">{k.unidade}</span> : null}
              </dd>
              <dt className="text-sm">{k.rotulo}</dt>
              <span className={`w-fit px-1.5 py-0.5 text-[10px] tracking-wide uppercase ${ETIQ[k.etiqueta]!.c}`}>{ETIQ[k.etiqueta]!.t}</span>
              {k.fonte ? <span className="text-xs text-[color:var(--muted)]">{k.fonte}</span> : null}
            </div>
          ))}
        </dl>
      ) : null}

      <section className="grid gap-2">
        <h2 className="text-xs tracking-[0.16em] uppercase text-[color:var(--muted)]">Síntese</h2>
        <p className="max-w-[75ch] whitespace-pre-line">{resposta}</p>
      </section>

      {r?.grafico || r?.paises ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {r.grafico ? <Barras g={r.grafico} /> : null}
          {r.paises ? (
            <MapaPaises
              valores={r.paises}
              titulo={r.paisesRotulo ?? 'Por país'}
              unidade={r.paisesRotulo ?? 'Valor'}
              fonte="as fontes deste relatório"
              topo={6}
            />
          ) : null}
        </div>
      ) : null}

      {r?.tabela ? (
        <section className="grid gap-2 break-inside-avoid">
          {r.tabela.titulo ? <h2 className="font-medium">{r.tabela.titulo}</h2> : null}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr style={{ background: AZUL }} className="text-left text-white">
                  {r.tabela.colunas.map((c) => (
                    <th key={c} className="px-3 py-2 font-medium">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {r.tabela.linhas.map((l, i) => (
                  <tr key={i} className="border-b border-[color:var(--border)] odd:bg-black/[0.03]">
                    {l.map((c, j) => (
                      <td key={j} className="px-3 py-2 align-top">
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <footer className="grid gap-2 border-t border-[color:var(--border)] pt-4 text-xs">
        <h2 className="tracking-[0.16em] uppercase text-[color:var(--muted)]">Fontes e método</h2>
        {todasFontes.length ? (
          <ol className="grid list-decimal gap-1 ps-5">
            {todasFontes.map((f, i) => (
              <li key={i}>
                {f.url ? (
                  <a href={f.url} target="_blank" rel="noopener noreferrer" className="underline">
                    {f.titulo}
                  </a>
                ) : (
                  f.titulo
                )}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-[color:var(--muted)]">Sem fontes externas: o agente usou só os factos da casa (catálogo e CRM da AGORAMOZ).</p>
        )}
        <p className="text-[color:var(--muted)]">
          Gerado por um agente de IA e por rever por uma pessoa. Etiquetas: Verificado = número do CRM ou de fonte com ligação; os restantes não são factos
          confirmados.
        </p>
      </footer>
    </article>
  );
}
