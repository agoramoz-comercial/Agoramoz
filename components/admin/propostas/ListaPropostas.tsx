import Link from 'next/link';
import { FileDown, Plus, Sparkles } from 'lucide-react';
import { GerirConteudos } from '@/components/admin/conteudos/GerirConteudos';
import { FiltrosPilula } from '@/components/admin/FiltrosPilula';
import { EscolherLinha } from '@/components/admin/registos/GerirLote';
import { DataHora, EmptyState } from '@/components/admin/primitives';
import { accoesConteudo, ARQUIVADOS, hrefConteudo } from '@/lib/admin/conteudos-gestao';
import { valor, type Moeda } from '@/lib/propostas/modelo';
import { ROTULO_ESTADO, type PropostaLinha } from '@/lib/propostas/leitura';

/**
 * A lista das propostas guardadas (0020). Componente de servidor; cada linha
 * é uma ligação. O total é o que a base calculou a partir das fases.
 */

const TH = 'border-b border-[color:var(--border)] px-3 py-2 text-left font-medium';
const TD = 'border-b border-[color:var(--border)] px-3 py-2.5 align-top';

export function ListaPropostas({
  itens: todas,
  truncado,
  podeCriar,
  papel,
  arquivadas = false,
}: {
  itens: readonly PropostaLinha[];
  truncado: boolean;
  podeCriar: boolean;
  papel: string;
  arquivadas?: boolean;
}) {
  const itens = todas.filter((p) => p.arquivada === arquivadas);
  const vista = arquivadas ? ARQUIVADOS : 'activos';
  const accoes = accoesConteudo('propostas', vista, papel);
  return (
    <section aria-labelledby="propostas-lista" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="propostas-lista" className="text-[length:var(--text-h3)] tracking-[-0.02em]">
          Propostas guardadas
        </h2>
        <div className="flex flex-wrap gap-2">
          {/* Carregar ou colar, ver o desenho e descarregar o PDF — sem gravar nada na base. */}
          <Link
            href="/admin/propostas/rapida"
            className="inline-flex min-h-11 items-center gap-2 rounded-[--radius-xs] border border-[color:var(--border)] px-4 text-sm hover:bg-[color:var(--surface-raised)]"
          >
            <FileDown aria-hidden className="size-4" />
            Gerar sem guardar
          </Link>
          {podeCriar && (
            <Link
              href="/admin/propostas/ia"
              className="inline-flex min-h-11 items-center gap-2 rounded-[--radius-xs] border border-[color:var(--border)] px-4 text-sm hover:bg-[color:var(--surface-raised)]"
            >
              <Sparkles aria-hidden className="size-4" />
              Criar com IA
            </Link>
          )}
          {podeCriar && (
            <Link
              href="/admin/propostas/nova"
              className="inline-flex min-h-11 items-center gap-2 rounded-[--radius-xs] bg-[color:var(--color-signal-600)] px-4 text-sm font-medium text-white"
            >
              <Plus aria-hidden className="size-4" />
              Nova proposta
            </Link>
          )}
        </div>
      </div>
      <FiltrosPilula
        rotulo="Filtrar por situação"
        itens={[
          { rotulo: 'Activas', href: hrefConteudo('propostas', 'activos'), contagem: todas.filter((p) => !p.arquivada).length, activa: !arquivadas },
          { rotulo: 'Arquivadas', href: hrefConteudo('propostas', ARQUIVADOS), contagem: todas.filter((p) => p.arquivada).length, activa: arquivadas },
        ]}
      />
      {itens.length > 0 ? <GerirConteudos key={vista} tipo="propostas" form="lote-propostas" vista={vista} accoes={accoes} /> : null}
      {itens.length === 0 ? (
        <EmptyState
          titulo={arquivadas ? 'Nenhuma proposta arquivada.' : todas.length > 0 ? 'Todas as propostas estão arquivadas.' : 'Ainda não há propostas guardadas.'}
          descricao={arquivadas ? undefined : 'Crie uma nova, ou cole o texto de uma proposta que já tenha escrita.'}
        />
      ) : (
        <div className="admin-cartao overflow-x-auto rounded-[24px] border border-[color:var(--border)]">
          <table className="w-full min-w-[48rem] border-collapse text-sm">
            <thead>
              <tr>
                {accoes.length > 0 ? <th scope="col" className={TH} aria-label="Seleccionar" /> : null}
                <th scope="col" className={TH}>
                  Projecto
                </th>
                <th scope="col" className={TH}>
                  Cliente
                </th>
                <th scope="col" className={TH}>
                  Estado
                </th>
                <th scope="col" className={`${TH} text-right`}>
                  Total
                </th>
                <th scope="col" className={`${TH} text-right`}>
                  Versão
                </th>
                <th scope="col" className={TH}>
                  Actualizada
                </th>
              </tr>
            </thead>
            <tbody>
              {itens.map((p) => (
                <tr key={p.id}>
                  {accoes.length > 0 ? (
                    <td className={TD}>
                      <EscolherLinha form="lote-propostas" id={p.id} rotulo={p.projeto} />
                    </td>
                  ) : null}
                  <td className={TD}>
                    <Link href={`/admin/propostas/${p.id}`} className="font-medium underline-offset-4 hover:underline">
                      {p.projeto}
                    </Link>
                    {p.dealId ? <span className="block text-xs text-[color:var(--muted)]">Ligada ao Pipeline</span> : null}
                  </td>
                  <td className={TD}>{p.cliente}</td>
                  <td className={TD}>{ROTULO_ESTADO[p.estado]}</td>
                  <td className={`${TD} text-right tabular-nums whitespace-nowrap`}>{valor(p.total, p.moeda as Moeda)}</td>
                  <td className={`${TD} text-right tabular-nums`}>{p.versao}</td>
                  <td className={TD}>
                    <DataHora valor={p.actualizada} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {truncado && <p className="text-sm text-[color:var(--muted)]">Mostram-se as 200 mais recentes.</p>}
    </section>
  );
}
