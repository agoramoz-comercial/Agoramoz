import Link from 'next/link';
import { precoUsd } from '@/content/loja/catalogo';
import { formatarTotais, type ResumoFinanceiro } from '@/lib/erp/financeiro-regras';

const ESTADO: Record<string, string> = { paga: 'Paga', reembolsada: 'Reembolsada', recusada: 'Recusada', enviada: 'Enviada', aceite: 'Aceite' };
const data = (s: string) => new Date(s).toLocaleDateString('pt-PT', { timeZone: 'Africa/Maputo' });

function Kpi({ rotulo, valor, nota }: { rotulo: string; valor: string; nota?: string }) {
  return (
    <div className="rounded-lg border border-[color:var(--border)] p-4">
      <p className="text-xs uppercase tracking-[0.12em] text-[color:var(--muted)]">{rotulo}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums">{valor}</p>
      {nota && <p className="mt-1 text-xs text-[color:var(--muted)]">{nota}</p>}
    </div>
  );
}

/** Departamento financeiro: o que entrou pelo PayPal e o que está em propostas. */
export function PainelFinanceiro({ r, nomes }: { r: ResumoFinanceiro; nomes: Readonly<Record<string, string>> }) {
  return (
    <section aria-labelledby="h-financeiro" className="mb-10">
      <h2 id="h-financeiro" className="mb-3 text-lg font-semibold">
        Departamento financeiro
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          rotulo="Recebido via PayPal"
          valor={r.paypal ? precoUsd(r.paypal.recebidoCents) : '—'}
          nota={r.paypal ? `${r.paypal.pagas} pagamento(s) · ${precoUsd(r.paypal.mesCents)} este mês` : 'Encomendas por ler (0041)'}
        />
        <Kpi
          rotulo="Reembolsado / por pagar"
          valor={r.paypal ? precoUsd(r.paypal.reembolsadoCents) : '—'}
          nota={r.paypal ? `${r.paypal.porPagar} checkout(s) aberto(s) sem pagamento` : undefined}
        />
        <Kpi
          rotulo="Propostas enviadas"
          valor={r.propostas ? formatarTotais(r.propostas.enviadas) : '—'}
          nota={r.propostas ? `${r.propostas.nEnviadas} à espera de resposta` : 'Propostas por ler (0020)'}
        />
        <Kpi
          rotulo="Propostas aceites"
          valor={r.propostas ? formatarTotais(r.propostas.aceites) : '—'}
          nota={r.propostas ? `${r.propostas.nAceites} aceite(s)` : undefined}
        />
      </div>

      {r.propostas && r.propostas.aceitesSemOportunidade.length > 0 && (
        <p role="status" className="mt-4 rounded-lg border border-[#FFD21F] bg-[#FFD21F]/10 px-4 py-3 text-sm">
          {r.propostas.aceitesSemOportunidade.length} proposta(s) aceite(s) sem oportunidade ligada não chegam à fila «A facturar». Abra cada uma e ligue-a a
          uma oportunidade; depois marque a oportunidade como «ganho».{' '}
          {r.propostas.aceitesSemOportunidade.slice(0, 5).map((p, i) => (
            <span key={p.id}>
              {i ? ', ' : ''}
              <Link className="underline" href={`/admin/propostas/${p.id}`}>
                {p.projeto}
              </Link>
            </span>
          ))}
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="mb-2 font-medium">Últimos pagamentos PayPal</h3>
          <ul className="divide-y divide-[color:var(--border)] border-y border-[color:var(--border)] text-sm">
            {(r.paypal?.recentes ?? []).map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {nomes[e.produto_id] ?? e.produto_id} <span className="text-[color:var(--muted)]">· {data(e.paga_em ?? e.created_at)}</span>
                </span>
                <span className="flex items-center gap-3 tabular-nums">
                  {precoUsd(e.valor_cents)} <span className="text-xs text-[color:var(--muted)]">{ESTADO[e.estado] ?? e.estado}</span>
                  {e.deal_id && (
                    <Link className="text-xs underline" href={`/admin/oportunidades/${e.deal_id}`}>
                      Oportunidade
                    </Link>
                  )}
                </span>
              </li>
            ))}
            {!r.paypal?.recentes.length && <li className="py-3 text-[color:var(--muted)]">Ainda não há pagamentos.</li>}
          </ul>
          <Link className="mt-2 inline-block text-xs underline" href="/admin/loja">
            Preços e encomendas na Loja
          </Link>
        </div>
        <div>
          <h3 className="mb-2 font-medium">Propostas em aberto e aceites</h3>
          <ul className="divide-y divide-[color:var(--border)] border-y border-[color:var(--border)] text-sm">
            {(r.propostas?.abertas ?? []).map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <Link className="underline" href={`/admin/propostas/${p.id}`}>
                  {p.projeto} <span className="text-[color:var(--muted)]">· {p.cliente}</span>
                </Link>
                <span className="flex items-center gap-3 tabular-nums">
                  {formatarTotais({ [p.moeda]: p.total })} <span className="text-xs text-[color:var(--muted)]">{ESTADO[p.estado] ?? p.estado}</span>
                </span>
              </li>
            ))}
            {!r.propostas?.abertas.length && <li className="py-3 text-[color:var(--muted)]">Nenhuma proposta enviada ou aceite.</li>}
          </ul>
          <Link className="mt-2 inline-block text-xs underline" href="/admin/propostas">
            Todas as propostas
          </Link>
        </div>
      </div>
    </section>
  );
}
