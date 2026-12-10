import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, Calculator, Lightbulb } from 'lucide-react';
import { Aviso, Campo, Casca, Escolha } from '@/components/matrix/app/Casca';
import { Navegacao } from '@/components/matrix/app/Navegacao';
import { EmBreve, SEM_INDICE, um, type Procura } from '@/components/matrix/app/comum';
import {
  coach,
  cumprimentoHabitos,
  fluxoMensal,
  lerSimulacao,
  meses,
  mesesAteMeta,
  moedaPrincipal,
  porSemana,
  semanas,
  simularPoupanca,
  somaPorSemana,
} from '@/lib/matrix/app/inteligencia';
import type { Habito, Objetivo, Registo, Tarefa } from '@/lib/matrix/app/painel';
import { formatarValor, lerValor, MOEDAS, progressoMeta, type ContaFin, type MetaFin, type Movimento, type Orcamento } from '@/lib/matrix/app/riqueza';
import { contasLigadas, idiomaDoVisitante, pessoaActual } from '@/lib/matrix/app/supabase';
import { areaTxt, textoConselho, TI } from '@/lib/matrix/app/textos-inteligencia';
import { T, tt } from '@/lib/matrix/app/textos';
import { diaNoFuso, somarDias } from '@/lib/matrix/app/validacao';
import { cn } from '@/lib/utils/cn';

export const metadata: Metadata = { title: 'Coach · Made In Mindset', ...SEM_INDICE };
export const dynamic = 'force-dynamic';

const H2 = 'font-display text-2xl font-semibold tracking-[-0.02em]';
const SEMANAS = 8;
const MESES = 6;

/** Barras simples, com os valores também em texto para leitores de ecrã. */
function Barras({ rotulos, valores, fmt, cor = 'var(--color-dado)' }: { rotulos: string[]; valores: (number | null)[]; fmt: (v: number) => string; cor?: string }) {
  const max = Math.max(1, ...valores.map((v) => v ?? 0));
  return (
    <ol className="mt-4 flex h-36 items-end gap-1.5">
      {valores.map((v, i) => (
        <li key={rotulos[i]} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
          <span className="text-[0.625rem] tabular-nums">{v === null ? '–' : fmt(v)}</span>
          <span
            className={cn('w-full', (v ?? 0) === 0 && 'bg-[color:var(--border)]')}
            style={{ height: `${Math.max(2, ((v ?? 0) / max) * 100)}px`, background: (v ?? 0) > 0 ? cor : undefined }}
          />
          <span className="text-[0.625rem] text-[color:var(--muted)]">{rotulos[i]}</span>
        </li>
      ))}
    </ol>
  );
}

export default async function Coach({ searchParams }: { searchParams: Procura }) {
  if (!contasLigadas()) return <EmBreve idioma={await idiomaDoVisitante()} />;
  const actual = await pessoaActual();
  if (!actual) redirect('/matrix/entrar');
  const { pessoa, supabase } = actual;
  const idioma = pessoa.idioma;
  const x = (b: { pt: string; en: string }) => tt(b, idioma);
  const hoje = diaNoFuso(new Date(), pessoa.fuso);
  const inicios = semanas(hoje, SEMANAS);
  const listaMeses = meses(hoje, MESES);
  const desde = inicios[0]!;

  // Tudo pela sessão da pessoa: a RLS só devolve o que é dela.
  const [o, ta, tf, h, r, c, m, orc, mf, mat, se, ca, rv] = await Promise.all([
    supabase.from('matrix_objetivos').select('id,titulo,categoria,criterio,prioridade,data_alvo,estado,criado_em').limit(200),
    supabase.from('matrix_tarefas').select('id,objetivo_id,titulo,data,feita_em,criado_em').is('feita_em', null).limit(1000),
    supabase.from('matrix_tarefas').select('feita_em').gte('feita_em', `${somarDias(desde, -1)}T00:00:00Z`).limit(5000),
    supabase.from('matrix_habitos').select('id,objetivo_id,nome,motivo,gatilho,vezes_semana,activo').eq('activo', true).limit(100),
    supabase.from('matrix_habitos_registos').select('habito_id,dia').gte('dia', desde).limit(5000),
    supabase.from('matrix_contas_fin').select('id,nome,tipo,natureza,moeda,saldo_inicial_cent,arquivada').limit(50),
    supabase.from('matrix_movimentos').select('id,conta_id,data,tipo,valor_cent,categoria,descricao').limit(50000),
    supabase.from('matrix_orcamentos').select('id,categoria,moeda,limite_cent').limit(100),
    supabase.from('matrix_metas_fin').select('id,titulo,moeda,alvo_cent,actual_cent,conta_id,data_alvo').order('criado_em').limit(3),
    supabase.from('matrix_materiais').select('titulo,estado,data_alvo,total,feito').limit(300),
    supabase.from('matrix_sessoes_estudo').select('dia,minutos').gte('dia', desde).limit(5000),
    supabase.from('matrix_cartoes').select('id', { count: 'exact', head: true }).lte('proxima', hoje),
    supabase.from('matrix_revisoes').select('semana').order('semana', { ascending: false }).limit(4),
  ]);
  const falhou = [o, ta, tf, h, r, c, m, orc, mf, mat, se, ca, rv].some((q) => q.error);

  const objetivos = (o.data ?? []) as Objetivo[];
  const abertas = (ta.data ?? []) as Tarefa[];
  const habitos = (h.data ?? []) as Habito[];
  const registos = (r.data ?? []) as Registo[];
  const contas = ((c.data ?? []) as ContaFin[]).map((k) => ({ ...k, saldo_inicial_cent: Number(k.saldo_inicial_cent) }));
  const movimentos = ((m.data ?? []) as Movimento[]).map((k) => ({ ...k, valor_cent: Number(k.valor_cent) }));
  const orcamentos = ((orc.data ?? []) as Orcamento[]).map((k) => ({ ...k, limite_cent: Number(k.limite_cent) }));
  const metas = ((mf.data ?? []) as MetaFin[]).map((k) => ({ ...k, alvo_cent: Number(k.alvo_cent), actual_cent: Number(k.actual_cent) }));
  const materiais = (mat.data ?? []) as { titulo: string; estado: string; data_alvo: string | null; total: number; feito: number }[];
  const sessoes = (se.data ?? []) as { dia: string; minutos: number }[];

  const conselhos = coach({
    hoje,
    objetivos,
    abertas,
    habitos,
    registos,
    contas,
    movimentos,
    orcamentos,
    materiais,
    diasEstudo: sessoes.map((k) => k.dia),
    cartoesDevidos: ca.count ?? 0,
    revisoes: ((rv.data ?? []) as { semana: string }[]).map((k) => k.semana),
  });
  const dinheiro = (cent: number, moeda: string) => formatarValor(cent, moeda, idioma);

  // Análise
  const feitasDias = ((tf.data ?? []) as { feita_em: string }[]).map((k) => diaNoFuso(new Date(k.feita_em), pessoa.fuso));
  const tarefasSem = porSemana(feitasDias, inicios);
  const habitosSem = cumprimentoHabitos(habitos, registos, inicios);
  const estudoSem = somaPorSemana(sessoes.map((k) => ({ dia: k.dia, valor: k.minutos })), inicios);
  const fmtData = (d: string) => new Intl.DateTimeFormat(idioma === 'en' ? 'en-GB' : 'pt-PT', { day: 'numeric', month: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
  const fmtMes = (mm: string) => new Intl.DateTimeFormat(idioma === 'en' ? 'en-GB' : 'pt-PT', { month: 'short', timeZone: 'UTC' }).format(new Date(`${mm}-01T00:00:00Z`));
  const rotSem = inicios.map(fmtData);
  const moeda = moedaPrincipal(contas, movimentos);
  const fluxo = moeda ? fluxoMensal(contas, movimentos, moeda, listaMeses) : [];
  const compacto = (cent: number) => new Intl.NumberFormat(idioma === 'en' ? 'en-GB' : 'pt-PT', { notation: 'compact', maximumFractionDigits: 1 }).format(cent / 100);

  // Simulador
  const sp = await searchParams;
  const pedido = um(sp.anos)
    ? lerSimulacao({ inicial: um(sp.inicial), mensal: um(sp.mensal), taxa: um(sp.taxa), anos: um(sp.anos), alvo: um(sp.alvo) }, lerValor)
    : undefined;
  const moedaSim = (MOEDAS as readonly string[]).includes(um(sp.moeda)) ? um(sp.moeda) : (moeda ?? 'MZN');
  const sim = pedido ? simularPoupanca(pedido) : null;
  const mesesMeta = pedido && pedido.alvo !== null ? mesesAteMeta({ actual: pedido.inicial, mensal: pedido.mensal, taxaAnual: pedido.taxaAnual, alvo: pedido.alvo }) : undefined;
  const maxAno = sim ? Math.max(1, ...sim.porAno) : 1;
  const decimal = (cent: number) => (cent / 100).toFixed(2).replace('.', idioma === 'en' ? '.' : ',');

  return (
    <Casca>
      <div lang={idioma === 'en' ? 'en' : 'pt-PT'}>
        <Navegacao actual="/matrix/app/coach" idioma={idioma} />
        <h1 className="font-display text-[length:var(--text-h2)] leading-[var(--leading-heading)] font-semibold tracking-[var(--tracking-heading)]">{x(TI.titulo)}</h1>
        <p className="mt-3 max-w-2xl text-sm text-[color:var(--muted)]">{x(TI.lead)}</p>
        {falhou && (
          <div className="mt-6">
            <Aviso tipo="erro">{x(T.erros.sistema)}</Aviso>
          </div>
        )}

        {/* Conselhos */}
        <section id="conselhos" aria-labelledby="h-cons" className="mt-10 scroll-mt-24">
          <h2 id="h-cons" className={cn(H2, 'flex items-center gap-2')}>
            <Lightbulb className="size-5" aria-hidden />
            {x(TI.conselhos)}
          </h2>
          {conselhos.length === 0 ? (
            <p className="mt-4 max-w-2xl text-sm text-[color:var(--muted)]">{x(TI.semConselhos)}</p>
          ) : (
            <ol className="mt-6 grid gap-px border border-[color:var(--border)] bg-[color:var(--border)] md:grid-cols-2">
              {conselhos.map((k, i) => {
                const t = textoConselho(k, idioma, dinheiro);
                return (
                  <li key={`${k.regra}-${i}`} className={cn('flex flex-col bg-[color:var(--surface)] p-5', conselhos.length % 2 === 1 && i === conselhos.length - 1 && 'md:col-span-2')}>
                    <p className="rule-label flex flex-wrap gap-x-3 text-[color:var(--muted)]">
                      <span className={cn('font-semibold', k.nivel === 'alto' && 'text-[color:var(--color-signal-700)]', k.nivel === 'medio' && 'text-[color:var(--on-surface)]')}>{x(TI.niveis[k.nivel])}</span>
                      <span>{areaTxt(k.area, idioma)}</span>
                      <span>
                        {x(TI.regra)} {k.regra}
                      </span>
                    </p>
                    <h3 className="font-display mt-2 text-lg font-semibold">{t.titulo}</h3>
                    <p className="mt-1 text-sm">
                      <span className="font-semibold">{x(TI.porque)}: </span>
                      {t.porque}
                    </p>
                    <Link href={k.ir} className="mt-auto inline-flex min-h-11 items-center gap-1 pt-3 text-sm font-semibold underline underline-offset-4">
                      {x(TI.agir)} <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* Análise */}
        <section id="analise" aria-labelledby="h-ana" className="mt-16 scroll-mt-24">
          <h2 id="h-ana" className={H2}>{x(TI.analise)}</h2>
          <p className="mt-2 text-sm text-[color:var(--muted)]">{x(TI.analiseLead)}</p>
          <div className="mt-6 grid gap-px border border-[color:var(--border)] bg-[color:var(--border)] md:grid-cols-2">
            <figure className="bg-[color:var(--surface)] p-5">
              <figcaption className="text-sm font-semibold">{x(TI.tarefasSemana)}</figcaption>
              <Barras rotulos={rotSem} valores={tarefasSem} fmt={String} />
            </figure>
            <figure className="bg-[color:var(--surface)] p-5">
              <figcaption className="text-sm font-semibold">{x(TI.habitosSemana)}</figcaption>
              {habitos.length === 0 ? (
                <p className="mt-4 text-sm text-[color:var(--muted)]">{x(TI.semHabitos)}</p>
              ) : (
                <>
                  <Barras rotulos={rotSem} valores={habitosSem} fmt={(v) => `${v}%`} />
                  <p className="mt-2 text-xs text-[color:var(--muted)]">{x(TI.habitosNota)}</p>
                </>
              )}
            </figure>
            <figure className="bg-[color:var(--surface)] p-5">
              <figcaption className="text-sm font-semibold">{x(TI.estudoSemana)}</figcaption>
              <Barras rotulos={rotSem} valores={estudoSem} fmt={String} />
            </figure>
            <figure className="bg-[color:var(--surface)] p-5">
              <figcaption className="text-sm font-semibold">
                {x(TI.fluxo)}
                {moeda && ` (${moeda})`}
              </figcaption>
              {!moeda ? (
                <p className="mt-4 text-sm text-[color:var(--muted)]">{x(TI.semDinheiro)}</p>
              ) : (
                <>
                  <ol className="mt-4 flex h-36 items-end gap-2">
                    {fluxo.map((f) => {
                      const max = Math.max(1, ...fluxo.flatMap((k) => [k.receitas, k.despesas]));
                      return (
                        <li key={f.mes} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                          <div className="flex w-full items-end gap-0.5">
                            <span className="flex-1 bg-[color:var(--color-dado)]" style={{ height: `${Math.max(2, (f.receitas / max) * 100)}px` }} title={dinheiro(f.receitas, moeda)} />
                            <span className="flex-1 bg-[color:var(--color-signal-600)]" style={{ height: `${Math.max(2, (f.despesas / max) * 100)}px` }} title={dinheiro(f.despesas, moeda)} />
                          </div>
                          <span className="text-[0.625rem] text-[color:var(--muted)]">{fmtMes(f.mes)}</span>
                        </li>
                      );
                    })}
                  </ol>
                  <table className="mt-3 w-full text-xs tabular-nums">
                    <thead>
                      <tr className="text-[color:var(--muted)]">
                        <th className="text-left font-normal" />
                        <th className="text-right font-normal">
                          <span className="mr-1 inline-block size-2 bg-[color:var(--color-dado)]" aria-hidden />
                          {x(TI.receitas)}
                        </th>
                        <th className="text-right font-normal">
                          <span className="mr-1 inline-block size-2 bg-[color:var(--color-signal-600)]" aria-hidden />
                          {x(TI.despesas)}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {fluxo.map((f) => (
                        <tr key={f.mes}>
                          <td>{fmtMes(f.mes)}</td>
                          <td className="text-right">{compacto(f.receitas)}</td>
                          <td className="text-right">{compacto(f.despesas)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </figure>
          </div>
        </section>

        {/* Simulador */}
        <section id="simulador" aria-labelledby="h-sim" className="mt-16 scroll-mt-24">
          <h2 id="h-sim" className={cn(H2, 'flex items-center gap-2')}>
            <Calculator className="size-5" aria-hidden />
            {x(TI.simulador)}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[color:var(--muted)]">{x(TI.simuladorLead)}</p>
          {metas.length > 0 && (
            <p className="mt-3 flex flex-wrap gap-x-4 text-sm">
              <span className="text-[color:var(--muted)]">{x(TI.preencherMeta)}:</span>
              {metas.map((g) => {
                const p = progressoMeta(g, contas, movimentos);
                const q = new URLSearchParams({ inicial: decimal(p.actual), mensal: um(sp.mensal) || '', taxa: um(sp.taxa) || '0', anos: um(sp.anos) || '5', alvo: decimal(g.alvo_cent), moeda: g.moeda });
                return (
                  <Link key={g.id} href={`/matrix/app/coach?${q.toString()}#simulador`} className="font-semibold underline underline-offset-4">
                    {g.titulo}
                  </Link>
                );
              })}
            </p>
          )}
          <form method="get" action="/matrix/app/coach#simulador" className="mt-6 grid gap-4 border border-[color:var(--border)] p-4 sm:grid-cols-6">
            <div className="sm:col-span-2">
              <Campo rotulo={x(TI.inicial)} name="inicial" inputMode="decimal" maxLength={20} defaultValue={um(sp.inicial)} />
            </div>
            <div className="sm:col-span-2">
              <Campo rotulo={x(TI.mensal)} name="mensal" inputMode="decimal" maxLength={20} defaultValue={um(sp.mensal)} />
            </div>
            <div className="sm:col-span-2">
              <Escolha rotulo={x(TI.moeda)} name="moeda" defaultValue={moedaSim} opcoes={MOEDAS.map((k) => ({ valor: k, nome: k }))} />
            </div>
            <div className="sm:col-span-2">
              <Campo rotulo={x(TI.taxa)} name="taxa" inputMode="decimal" maxLength={5} defaultValue={um(sp.taxa) || '0'} />
            </div>
            <div className="sm:col-span-2">
              <Campo rotulo={x(TI.anos)} name="anos" inputMode="numeric" maxLength={2} required defaultValue={um(sp.anos) || '5'} />
            </div>
            <div className="sm:col-span-2">
              <Campo rotulo={x(TI.alvo)} name="alvo" inputMode="decimal" maxLength={20} defaultValue={um(sp.alvo)} />
            </div>
            <div className="sm:col-span-6">
              <button type="submit" className="inline-flex min-h-11 items-center bg-[color:var(--on-surface)] px-5 text-sm font-semibold text-[color:var(--surface)]">
                {x(TI.calcular)}
              </button>
            </div>
          </form>

          {pedido === null && (
            <div className="mt-4">
              <Aviso tipo="erro">{x(TI.invalido)}</Aviso>
            </div>
          )}
          {sim && pedido && (
            <div className="mt-6" role="status">
              <dl className="grid gap-px border border-[color:var(--border)] bg-[color:var(--border)] sm:grid-cols-3">
                {(
                  [
                    [TI.final, sim.final],
                    [TI.depositado, sim.depositado],
                    [TI.juros, sim.juros],
                  ] as const
                ).map(([rot, v]) => (
                  <div key={rot.pt} className="bg-[color:var(--surface)] p-5">
                    <dt className="text-sm text-[color:var(--muted)]">{x(rot)}</dt>
                    <dd className="numeral mt-1 text-2xl tabular-nums">{dinheiro(v, moedaSim)}</dd>
                  </div>
                ))}
              </dl>
              {mesesMeta !== undefined && (
                <p className="mt-4 text-sm font-semibold">
                  {mesesMeta === null ? x(TI.nuncaChega) : `${x(TI.chega)} ${mesesMeta} ${x(TI.meses)} (${new Intl.NumberFormat(idioma === 'en' ? 'en-GB' : 'pt-PT', { maximumFractionDigits: 1 }).format(mesesMeta / 12)} ${x(TI.anos).toLowerCase()}).`}
                </p>
              )}
              <ol className="mt-6 flex h-40 items-end gap-1" aria-label={x(TI.anos)}>
                {sim.porAno.map((v, i) => (
                  <li key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${x(TI.ano)} ${i + 1}: ${dinheiro(v, moedaSim)}`}>
                    <span className="w-full bg-[color:var(--color-dado)]" style={{ height: `${Math.max(2, (v / maxAno) * 120)}px` }} />
                    <span className="text-[0.625rem] text-[color:var(--muted)]">{i + 1}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
      </div>
    </Casca>
  );
}
