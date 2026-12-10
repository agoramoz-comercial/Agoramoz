import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Plus, Trash2 } from 'lucide-react';
import { Aviso, Campo, Casca, Escolha } from '@/components/matrix/app/Casca';
import { Botao } from '@/components/matrix/app/Botao';
import { Navegacao } from '@/components/matrix/app/Navegacao';
import { EmBreve, MensagemErro, SEM_INDICE, um, type Procura } from '@/components/matrix/app/comum';
import {
  actualizarMetaFin,
  actualizarPassivo,
  apagarMetaFin,
  apagarMovimento,
  apagarOrcamento,
  arquivarContaFin,
  criarContaFin,
  criarMetaFin,
  criarMovimento,
  guardarOrcamento,
} from '@/lib/matrix/app/riqueza-acoes';
import {
  CATEGORIAS_DESPESA,
  CATEGORIAS_MOV,
  MOEDAS,
  TIPOS_CONTA,
  estadoOrcamentos,
  fluxoDoMes,
  formatarValor,
  mesDe,
  patrimonio,
  progressoMeta,
  saldoConta,
  type ContaFin,
  type MetaFin,
  type Movimento,
  type Orcamento,
} from '@/lib/matrix/app/riqueza';
import { contasLigadas, idiomaDoVisitante, pessoaActual } from '@/lib/matrix/app/supabase';
import { CATEGORIAS_MOV_TXT, TIPOS_CONTA_TXT, TR } from '@/lib/matrix/app/textos-riqueza';
import { tt } from '@/lib/matrix/app/textos';
import { diaNoFuso } from '@/lib/matrix/app/validacao';
import { cn } from '@/lib/utils/cn';

export const metadata: Metadata = { title: 'Dinheiro · Made In Mindset', ...SEM_INDICE };
export const dynamic = 'force-dynamic';

const H2 = 'font-display text-2xl font-semibold tracking-[-0.02em]';

export default async function Dinheiro({ searchParams }: { searchParams: Procura }) {
  if (!contasLigadas()) return <EmBreve idioma={await idiomaDoVisitante()} />;
  const actual = await pessoaActual();
  if (!actual) redirect('/matrix/entrar');
  const { pessoa, supabase } = actual;
  const idioma = pessoa.idioma;
  const x = (b: { pt: string; en: string }) => tt(b, idioma);
  const hoje = diaNoFuso(new Date(), pessoa.fuso);
  const mes = mesDe(hoje);

  const [c, m, o, g] = await Promise.all([
    supabase.from('matrix_contas_fin').select('id,nome,tipo,natureza,moeda,saldo_inicial_cent,arquivada').order('criado_em').limit(50),
    supabase.from('matrix_movimentos').select('id,conta_id,data,tipo,valor_cent,categoria,descricao').order('data', { ascending: false }).order('criado_em', { ascending: false }).limit(50000),
    supabase.from('matrix_orcamentos').select('id,categoria,moeda,limite_cent').limit(100),
    supabase.from('matrix_metas_fin').select('id,titulo,moeda,alvo_cent,actual_cent,conta_id,data_alvo').order('criado_em').limit(50),
  ]);
  const falhou = [c, m, o, g].some((q) => q.error);
  // bigint chega como número (valores < 2^53, garantido pelos checks da 0038).
  const contas = ((c.data ?? []) as ContaFin[]).map((k) => ({ ...k, saldo_inicial_cent: Number(k.saldo_inicial_cent) }));
  const movimentos = ((m.data ?? []) as Movimento[]).map((k) => ({ ...k, valor_cent: Number(k.valor_cent) }));
  const orcamentos = ((o.data ?? []) as Orcamento[]).map((k) => ({ ...k, limite_cent: Number(k.limite_cent) }));
  const metas = ((g.data ?? []) as MetaFin[]).map((k) => ({ ...k, alvo_cent: Number(k.alvo_cent), actual_cent: Number(k.actual_cent) }));

  const visiveis = contas.filter((k) => !k.arquivada);
  const ativas = visiveis.filter((k) => k.natureza === 'ativo');
  const pat = patrimonio(contas, movimentos);
  const fluxo = fluxoDoMes(contas, movimentos, mes);
  const orc = estadoOrcamentos(orcamentos, contas, movimentos, mes);
  const fmt = (cent: number, moeda: string) => formatarValor(cent, moeda, idioma);
  const contaDe = new Map(contas.map((k) => [k.id, k]));
  const sp = await searchParams;
  const opcoesMoeda = MOEDAS.map((v) => ({ valor: v, nome: v }));
  const moedaPadrao = 'MZN';

  return (
    <Casca>
      <div lang={idioma === 'en' ? 'en' : 'pt-PT'}>
        <Navegacao actual="/matrix/app/dinheiro" idioma={idioma} />
        <h1 className="font-display text-[length:var(--text-h2)] leading-[var(--leading-heading)] font-semibold tracking-[var(--tracking-heading)]">{x(TR.titulo)}</h1>
        <p className="mt-3 max-w-2xl text-sm text-[color:var(--muted)]">{x(TR.lead)}</p>
        <div className="mt-6">
          <MensagemErro erro={um(sp.erro)} idioma={idioma} />
          {falhou && <Aviso tipo="erro">{idioma === 'en' ? 'Something failed on our side. Please try again.' : 'Algo falhou do nosso lado. Tente de novo.'}</Aviso>}
        </div>

        {/* Património e mês, por moeda */}
        <section aria-labelledby="h-pat" className="mt-6">
          <h2 id="h-pat" className="sr-only">{x(TR.patrimonio)}</h2>
          {pat.length === 0 ? (
            <p className="text-sm text-[color:var(--muted)]">{x(TR.patrimonioVazio)}</p>
          ) : (
            <ul className={cn('grid gap-px border border-[color:var(--border)] bg-[color:var(--border)]', pat.length > 1 && 'md:grid-cols-2')}>
              {pat.map((p) => {
                const f = fluxo.find((k) => k.moeda === p.moeda);
                return (
                  <li key={p.moeda} className="bg-[color:var(--surface)] p-5 sm:p-6">
                    <p className="rule-label text-[color:var(--muted)]">
                      {x(TR.patrimonio)} · {p.moeda}
                    </p>
                    <p className={cn('numeral mt-2 text-3xl tabular-nums sm:text-4xl', p.liquido < 0 && 'text-[color:var(--color-signal-700)]')}>{fmt(p.liquido, p.moeda)}</p>
                    <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <dt className="text-[color:var(--muted)]">{x(TR.ativos)}</dt>
                        <dd className="tabular-nums">{fmt(p.ativos, p.moeda)}</dd>
                      </div>
                      <div>
                        <dt className="text-[color:var(--muted)]">{x(TR.passivos)}</dt>
                        <dd className="tabular-nums">{fmt(p.passivos, p.moeda)}</dd>
                      </div>
                      <div>
                        <dt className="text-[color:var(--muted)]">
                          {x(TR.receitas)} · {x(TR.esteMes)}
                        </dt>
                        <dd className="tabular-nums">{fmt(f?.receitas ?? 0, p.moeda)}</dd>
                      </div>
                      <div>
                        <dt className="text-[color:var(--muted)]">
                          {x(TR.despesas)} · {x(TR.esteMes)}
                        </dt>
                        <dd className="tabular-nums">{fmt(f?.despesas ?? 0, p.moeda)}</dd>
                      </div>
                    </dl>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-2 text-xs text-[color:var(--muted)]">{x(TR.aviso)}</p>
        </section>

        <div className="mt-14 grid gap-12 lg:grid-cols-12">
          {/* Movimentos */}
          <section id="movimentos" aria-labelledby="h-mov" className="scroll-mt-24 lg:col-span-7">
            <h2 id="h-mov" className={H2}>{x(TR.movimentos)}</h2>
            {ativas.length === 0 ? (
              <p className="mt-4 text-sm text-[color:var(--muted)]">{x(TR.semContasAtivas)}</p>
            ) : (
              <form action={criarMovimento} className="mt-4 grid gap-4 border border-[color:var(--border)] p-4 sm:grid-cols-6">
                <div className="sm:col-span-2">
                  <Escolha rotulo={x(TR.tipo)} name="tipo" defaultValue="despesa" opcoes={[{ valor: 'despesa', nome: x(TR.despesa) }, { valor: 'receita', nome: x(TR.receita) }]} />
                </div>
                <div className="sm:col-span-2">
                  <Campo rotulo={x(TR.valor)} name="valor" required inputMode="decimal" autoComplete="off" maxLength={24} />
                </div>
                <div className="sm:col-span-2">
                  <Campo rotulo={x(TR.data)} name="data" type="date" required defaultValue={hoje} />
                </div>
                <div className="sm:col-span-3">
                  <Escolha rotulo={x(TR.conta)} name="conta_id" opcoes={ativas.map((k) => ({ valor: k.id, nome: `${k.nome} (${k.moeda})` }))} />
                </div>
                <div className="sm:col-span-3">
                  <Escolha rotulo={x(TR.categoria)} name="categoria" defaultValue="alimentacao" opcoes={CATEGORIAS_MOV.map((v) => ({ valor: v, nome: x(CATEGORIAS_MOV_TXT[v]!) }))} />
                </div>
                <div className="sm:col-span-6">
                  <Campo rotulo={x(TR.descricao)} name="descricao" maxLength={200} />
                </div>
                <div className="sm:col-span-6">
                  <Botao>
                    <Plus className="size-4" aria-hidden />
                    {x(TR.novoMovimento)}
                  </Botao>
                </div>
              </form>
            )}
            {movimentos.length === 0 ? (
              <p className="mt-4 text-sm text-[color:var(--muted)]">{x(TR.movimentosVazio)}</p>
            ) : (
              <ul className="mt-6 divide-y divide-[color:var(--border)] border-y border-[color:var(--border)]">
                {movimentos.slice(0, 30).map((k) => {
                  const ct = contaDe.get(k.conta_id);
                  return (
                    <li key={k.id} className="flex items-center gap-3 py-2 text-sm">
                      <span className="w-20 shrink-0 text-[color:var(--muted)] tabular-nums">{`${k.data.slice(8)}/${k.data.slice(5, 7)}`}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{k.descricao ?? x(CATEGORIAS_MOV_TXT[k.categoria] ?? TR.despesa)}</span>
                        <span className="block text-xs text-[color:var(--muted)]">
                          {x(CATEGORIAS_MOV_TXT[k.categoria] ?? TR.despesa)} · {ct?.nome}
                        </span>
                      </span>
                      <span className={cn('tabular-nums whitespace-nowrap', k.tipo === 'receita' && 'text-[color:var(--color-dado)]')}>
                        {k.tipo === 'receita' ? '+' : '−'}
                        {ct ? fmt(k.valor_cent, ct.moeda) : k.valor_cent / 100}
                      </span>
                      <form action={apagarMovimento}>
                        <input type="hidden" name="id" value={k.id} />
                        <Botao variante="texto" aria-label={`${x(TR.apagar)}: ${k.descricao ?? k.categoria} ${k.data}`}>
                          <Trash2 className="size-4" aria-hidden />
                        </Botao>
                      </form>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Contas */}
          <section id="contas" aria-labelledby="h-contas" className="scroll-mt-24 lg:col-span-5">
            <h2 id="h-contas" className={H2}>{x(TR.contas)}</h2>
            <ul className="mt-4 space-y-3">
              {visiveis.map((k) => (
                <li key={k.id} className="border-t border-[color:var(--border)] pt-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-semibold">{k.nome}</p>
                    <p className={cn('tabular-nums', k.natureza === 'passivo' && 'text-[color:var(--color-signal-700)]')}>
                      {k.natureza === 'passivo' && '−'}
                      {fmt(saldoConta(k, movimentos), k.moeda)}
                    </p>
                  </div>
                  <p className="text-xs text-[color:var(--muted)]">{x(TIPOS_CONTA_TXT[k.tipo] ?? TIPOS_CONTA_TXT.outro!)}</p>
                  <div className="mt-1 flex flex-wrap items-end gap-2">
                    {k.natureza === 'passivo' && (
                      <form action={actualizarPassivo} className="flex items-end gap-2">
                        <input type="hidden" name="id" value={k.id} />
                        <Campo rotulo={x(TR.emDivida)} name="saldo" inputMode="decimal" required maxLength={24} defaultValue={(k.saldo_inicial_cent / 100).toFixed(2)} />
                        <Botao variante="linha">{x(TR.actualizar)}</Botao>
                      </form>
                    )}
                    <form action={arquivarContaFin}>
                      <input type="hidden" name="id" value={k.id} />
                      <Botao variante="texto" className="px-0 text-xs">{x(TR.arquivar)}</Botao>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
            <details className="mt-6 border border-[color:var(--border)]" open={visiveis.length === 0}>
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-4 text-sm font-semibold">
                <Plus className="size-4" aria-hidden />
                {x(TR.novaConta)}
              </summary>
              <form action={criarContaFin} className="grid gap-4 p-4 pt-0">
                <Campo rotulo={x(TR.nomeConta)} name="nome" required maxLength={80} />
                <Escolha rotulo={x(TR.tipo)} name="tipo" defaultValue="banco" opcoes={TIPOS_CONTA.map((v) => ({ valor: v, nome: x(TIPOS_CONTA_TXT[v]!) }))} />
                <Escolha rotulo={x(TR.moeda)} name="moeda" defaultValue={moedaPadrao} opcoes={opcoesMoeda} />
                <Campo rotulo={x(TR.saldoInicial)} ajuda={x(TR.saldoAjuda)} name="saldo" inputMode="decimal" maxLength={24} placeholder="0,00" />
                <div>
                  <Botao>{x(TR.acrescentar)}</Botao>
                </div>
              </form>
            </details>
          </section>
        </div>

        {/* Orçamentos */}
        <section id="orcamentos" aria-labelledby="h-orc" className="mt-16 scroll-mt-24">
          <h2 id="h-orc" className={H2}>{x(TR.orcamentos)}</h2>
          {orc.length === 0 ? (
            <p className="mt-4 text-sm text-[color:var(--muted)]">{x(TR.orcamentosVazio)}</p>
          ) : (
            <ul className={cn('mt-6 grid gap-px border border-[color:var(--border)] bg-[color:var(--border)] md:grid-cols-2', orc.length >= 3 && 'lg:grid-cols-3', orc.length === 1 && 'md:grid-cols-1')}>
              {orc.map((k) => (
                <li key={k.id} className="bg-[color:var(--surface)] p-5">
                  <p className="rule-label flex justify-between text-[color:var(--muted)]">
                    <span>{x(CATEGORIAS_MOV_TXT[k.categoria] ?? TR.despesa)}</span>
                    <span>{k.moeda}</span>
                  </p>
                  <p className="mt-2 text-sm tabular-nums">
                    {fmt(k.gasto, k.moeda)} {x(TR.de)} {fmt(k.limite_cent, k.moeda)}
                  </p>
                  <div className="mt-2 h-1.5 bg-[color:var(--surface-raised)]" role="img" aria-label={`${fmt(k.gasto, k.moeda)} / ${fmt(k.limite_cent, k.moeda)}`}>
                    <div
                      className={cn('h-full', k.excedido ? 'bg-[color:var(--color-signal-600)]' : 'bg-[color:var(--color-dado)]')}
                      style={{ width: `${Math.min(100, (k.gasto / k.limite_cent) * 100)}%` }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className={k.excedido ? 'font-semibold text-[color:var(--color-signal-700)]' : 'text-[color:var(--muted)]'}>
                      {k.excedido ? x(TR.excedido) : `${x(TR.restam)} ${fmt(k.restante, k.moeda)}`}
                    </span>
                    <form action={apagarOrcamento}>
                      <input type="hidden" name="id" value={k.id} />
                      <Botao variante="texto" aria-label={`${x(TR.apagar)}: ${k.categoria} ${k.moeda}`}>
                        <Trash2 className="size-4" aria-hidden />
                      </Botao>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <form action={guardarOrcamento} className="mt-6 grid max-w-3xl gap-4 border border-[color:var(--border)] p-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <Escolha rotulo={x(TR.categoria)} name="categoria" defaultValue="alimentacao" opcoes={CATEGORIAS_DESPESA.map((v) => ({ valor: v, nome: x(CATEGORIAS_MOV_TXT[v]!) }))} />
            </div>
            <Escolha rotulo={x(TR.moeda)} name="moeda" defaultValue={moedaPadrao} opcoes={opcoesMoeda} />
            <Campo rotulo={x(TR.limite)} name="limite" required inputMode="decimal" maxLength={24} />
            <div className="sm:col-span-4">
              <Botao variante="linha">{x(TR.definir)}</Botao>
            </div>
          </form>
        </section>

        {/* Metas */}
        <section id="metas" aria-labelledby="h-metas" className="mt-16 scroll-mt-24">
          <h2 id="h-metas" className={H2}>{x(TR.metas)}</h2>
          {metas.length === 0 ? (
            <p className="mt-4 text-sm text-[color:var(--muted)]">{x(TR.metasVazio)}</p>
          ) : (
            <ul className={cn('mt-6 grid gap-px border border-[color:var(--border)] bg-[color:var(--border)]', metas.length > 1 && 'md:grid-cols-2')}>
              {metas.map((k) => {
                const p = progressoMeta(k, contas, movimentos);
                return (
                  <li key={k.id} className="flex flex-col gap-2 bg-[color:var(--surface)] p-5">
                    <h3 className="font-display text-lg font-semibold">{k.titulo}</h3>
                    <p className="text-sm tabular-nums">
                      {fmt(p.actual, k.moeda)} {x(TR.de)} {fmt(k.alvo_cent, k.moeda)}
                      {p.cumprida && <span className="ml-2 font-semibold text-[color:var(--color-dado)]">· {x(TR.cumprida)}</span>}
                    </p>
                    <div className="h-1.5 bg-[color:var(--surface-raised)]" role="img" aria-label={`${fmt(p.actual, k.moeda)} / ${fmt(k.alvo_cent, k.moeda)}`}>
                      <div className="h-full bg-[color:var(--color-dado)]" style={{ width: `${Math.min(100, (p.actual / k.alvo_cent) * 100)}%` }} />
                    </div>
                    <p className="text-xs text-[color:var(--muted)]">
                      {p.fonte === 'conta' ? `${x(TR.medidoPelaConta)} «${contaDe.get(k.conta_id!)?.nome}»` : x(TR.declarado)}
                      {k.data_alvo && ` · ${x(TR.dataAlvo)}: ${k.data_alvo}`}
                    </p>
                    <div className="mt-auto flex flex-wrap items-end gap-2 pt-2">
                      {p.fonte === 'declarado' && (
                        <form action={actualizarMetaFin} className="flex items-end gap-2">
                          <input type="hidden" name="id" value={k.id} />
                          <Campo rotulo={x(TR.valorActual)} name="actual" inputMode="decimal" maxLength={24} defaultValue={(k.actual_cent / 100).toFixed(2)} />
                          <Botao variante="linha">{x(TR.actualizar)}</Botao>
                        </form>
                      )}
                      <form action={apagarMetaFin}>
                        <input type="hidden" name="id" value={k.id} />
                        <Botao variante="texto" aria-label={`${x(TR.apagar)}: ${k.titulo}`}>
                          <Trash2 className="size-4" aria-hidden />
                        </Botao>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <details className="mt-6 max-w-3xl border border-[color:var(--border)]" open={metas.length === 0}>
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-4 text-sm font-semibold">
              <Plus className="size-4" aria-hidden />
              {x(TR.novaMeta)}
            </summary>
            <form action={criarMetaFin} className="grid gap-4 p-4 pt-0 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <Campo rotulo={x(TR.tituloMeta)} name="titulo" required maxLength={120} />
              </div>
              <Escolha rotulo={x(TR.moeda)} name="moeda" defaultValue={moedaPadrao} opcoes={opcoesMoeda} />
              <Campo rotulo={x(TR.alvo)} name="alvo" required inputMode="decimal" maxLength={24} />
              <div className="sm:col-span-2">
                <Escolha
                  rotulo={x(TR.contaLigada)}
                  name="conta_id"
                  defaultValue=""
                  opcoes={[{ valor: '', nome: x(TR.nenhuma) }, ...ativas.map((k) => ({ valor: k.id, nome: `${k.nome} (${k.moeda})` }))]}
                />
              </div>
              <Campo rotulo={x(TR.dataAlvo)} name="data_alvo" type="date" min={hoje} />
              <div className="flex items-end">
                <Botao>{x(TR.acrescentar)}</Botao>
              </div>
            </form>
          </details>
        </section>
      </div>
    </Casca>
  );
}
