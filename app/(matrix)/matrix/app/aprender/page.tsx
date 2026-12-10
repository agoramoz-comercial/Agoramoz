import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { Aviso, Campo, Casca, Escolha, Texto } from '@/components/matrix/app/Casca';
import { Botao } from '@/components/matrix/app/Botao';
import { Navegacao } from '@/components/matrix/app/Navegacao';
import { EmBreve, MensagemErro, SEM_INDICE, um, type Procura } from '@/components/matrix/app/comum';
import { diasSeguidos, minutosSemana, ritmoNecessario } from '@/lib/matrix/app/aprender';
import {
  apagarCartao,
  apagarMaterial,
  criarCartao,
  criarMaterial,
  mudarEstadoMaterial,
  registarSessao,
  reverCartao,
} from '@/lib/matrix/app/aprender-acoes';
import { ESTADOS_MATERIAL, TIPOS_MATERIAL, UNIDADES } from '@/lib/matrix/app/aprender-validacao';
import { contasLigadas, idiomaDoVisitante, pessoaActual } from '@/lib/matrix/app/supabase';
import { ESTADOS_MATERIAL_TXT, TA, TIPOS_MATERIAL_TXT, UNIDADES_TXT } from '@/lib/matrix/app/textos-aprender';
import { T, tt } from '@/lib/matrix/app/textos';
import { diaNoFuso, somarDias } from '@/lib/matrix/app/validacao';
import { cn } from '@/lib/utils/cn';

export const metadata: Metadata = { title: 'Aprender · Made In Mindset', ...SEM_INDICE };
export const dynamic = 'force-dynamic';

const H2 = 'font-display text-2xl font-semibold tracking-[-0.02em]';

interface Material {
  id: string;
  titulo: string;
  tipo: string;
  fonte: string | null;
  url: string | null;
  unidade: string;
  total: number;
  feito: number;
  data_alvo: string | null;
  estado: string;
}
interface Cartao {
  id: string;
  material_id: string | null;
  frente: string;
  verso: string;
  proxima: string;
  repeticoes: number;
}

export default async function Aprender({ searchParams }: { searchParams: Procura }) {
  if (!contasLigadas()) return <EmBreve idioma={await idiomaDoVisitante()} />;
  const actual = await pessoaActual();
  if (!actual) redirect('/matrix/entrar');
  const { pessoa, supabase } = actual;
  const idioma = pessoa.idioma;
  const x = (b: { pt: string; en: string }) => tt(b, idioma);
  const hoje = diaNoFuso(new Date(), pessoa.fuso);

  const [m, s, c] = await Promise.all([
    supabase.from('matrix_materiais').select('id,titulo,tipo,fonte,url,unidade,total,feito,data_alvo,estado').order('criado_em', { ascending: false }).limit(300),
    supabase.from('matrix_sessoes_estudo').select('dia,minutos').gte('dia', somarDias(hoje, -400)).limit(20000),
    supabase.from('matrix_cartoes').select('id,material_id,frente,verso,proxima,repeticoes').order('proxima').limit(10000),
  ]);
  const falhou = [m, s, c].some((q) => q.error);
  const materiais = (m.data ?? []) as Material[];
  const sessoes = (s.data ?? []) as { dia: string; minutos: number }[];
  const cartoes = (c.data ?? []) as Cartao[];
  const devidos = cartoes.filter((k) => k.proxima <= hoje);
  const proximo = devidos[0];
  const semana = minutosSemana(sessoes, hoje);
  const totalSemana = semana.reduce((a, d) => a + d.minutos, 0);
  const maxDia = Math.max(1, ...semana.map((d) => d.minutos));
  const seguidos = diasSeguidos(sessoes.map((k) => k.dia), hoje);
  const nomeMaterial = new Map(materiais.map((k) => [k.id, k.titulo]));
  const ordem = (e: string) => ['a_estudar', 'por_comecar', 'pausado', 'concluido'].indexOf(e);
  const lista = [...materiais].sort((a, b) => ordem(a.estado) - ordem(b.estado));
  const diaCurto = (d: string) =>
    new Intl.DateTimeFormat(idioma === 'en' ? 'en-GB' : 'pt-PT', { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
  const sp = await searchParams;

  return (
    <Casca>
      <div lang={idioma === 'en' ? 'en' : 'pt-PT'}>
        <Navegacao actual="/matrix/app/aprender" idioma={idioma} />
        <h1 className="font-display text-[length:var(--text-h2)] leading-[var(--leading-heading)] font-semibold tracking-[var(--tracking-heading)]">{x(TA.titulo)}</h1>
        <p className="mt-3 max-w-2xl text-sm text-[color:var(--muted)]">{x(TA.lead)}</p>
        <div className="mt-6">
          <MensagemErro erro={um(sp.erro)} idioma={idioma} />
          {falhou && <Aviso tipo="erro">{x(T.erros.sistema)}</Aviso>}
        </div>

        {/* Números e semana */}
        <section aria-label={x(TA.minutosSemana)} className="mt-6 grid gap-px border border-[color:var(--border)] bg-[color:var(--border)] sm:grid-cols-3">
          <div className="bg-[color:var(--surface)] p-5">
            <p className="numeral text-4xl tabular-nums">{seguidos}</p>
            <p className="mt-1 text-sm text-[color:var(--muted)]">{x(TA.seguidos)}</p>
          </div>
          <div className="bg-[color:var(--surface)] p-5">
            <p className="numeral text-4xl tabular-nums">{totalSemana}</p>
            <p className="mt-1 text-sm text-[color:var(--muted)]">{x(TA.minutosSemana)}</p>
            <ol className="mt-3 flex h-12 items-end gap-1" aria-hidden>
              {semana.map((d) => (
                <li key={d.dia} className="flex flex-1 flex-col items-center gap-1">
                  <span className={cn('w-full bg-[color:var(--color-dado)]', d.minutos === 0 && 'bg-[color:var(--border)]')} style={{ height: `${Math.max(2, (d.minutos / maxDia) * 36)}px` }} />
                  <span className="text-[0.625rem] text-[color:var(--muted)]">{diaCurto(d.dia)}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="bg-[color:var(--surface)] p-5">
            <p className="numeral text-4xl tabular-nums">{devidos.length}</p>
            <p className="mt-1 text-sm text-[color:var(--muted)]">{x(TA.cartoesHoje)}</p>
          </div>
        </section>

        {/* Revisão de cartões */}
        <section id="revisao" aria-labelledby="h-rev" className="mt-14 scroll-mt-24">
          <h2 id="h-rev" className={H2}>{x(TA.revisao)}</h2>
          <p className="mt-2 max-w-2xl text-xs text-[color:var(--muted)]">{x(TA.metodo)}</p>
          {!proximo ? (
            <p className="mt-4 text-sm text-[color:var(--muted)]">{x(TA.revisaoVazia)}</p>
          ) : (
            <div className="mt-6 max-w-2xl border border-[color:var(--on-surface)] p-6">
              <p className="rule-label text-[color:var(--muted)]">
                {proximo.material_id ? nomeMaterial.get(proximo.material_id) : x(TA.cartoes)} · {devidos.length} {x(TA.faltam)}
              </p>
              <p className="font-display mt-3 text-xl font-semibold whitespace-pre-line">{proximo.frente}</p>
              <details className="mt-4">
                <summary className="inline-flex min-h-11 cursor-pointer items-center border border-[color:var(--border)] px-4 text-sm font-semibold">{x(TA.mostrar)}</summary>
                <p className="mt-4 whitespace-pre-line">{proximo.verso}</p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {(
                    [
                      [0, TA.errei, 'sinal'],
                      [3, TA.dificil, 'linha'],
                      [4, TA.bem, 'cheio'],
                      [5, TA.facil, 'linha'],
                    ] as const
                  ).map(([nota, rotulo, variante]) => (
                    <form key={nota} action={reverCartao}>
                      <input type="hidden" name="id" value={proximo.id} />
                      <input type="hidden" name="nota" value={nota} />
                      <Botao variante={variante}>{x(rotulo)}</Botao>
                    </form>
                  ))}
                </div>
              </details>
            </div>
          )}
        </section>

        {/* Biblioteca */}
        <section id="biblioteca" aria-labelledby="h-bib" className="mt-16 scroll-mt-24">
          <h2 id="h-bib" className={H2}>{x(TA.biblioteca)}</h2>
          {lista.length === 0 ? (
            <p className="mt-4 text-sm text-[color:var(--muted)]">{x(TA.bibliotecaVazia)}</p>
          ) : (
            <ul className={cn('mt-6 grid gap-px border border-[color:var(--border)] bg-[color:var(--border)]', lista.length > 1 && 'md:grid-cols-2')}>
              {lista.map((k) => {
                const ritmo = k.estado === 'concluido' ? null : ritmoNecessario(k, hoje);
                const unidade = x(UNIDADES_TXT[k.unidade] ?? UNIDADES_TXT.capitulos!);
                return (
                  <li key={k.id} className="flex flex-col gap-2 bg-[color:var(--surface)] p-5">
                    <p className="rule-label flex justify-between gap-2 text-[color:var(--muted)]">
                      <span>{x(TIPOS_MATERIAL_TXT[k.tipo] ?? TIPOS_MATERIAL_TXT.outro!)}</span>
                      <span>{x(ESTADOS_MATERIAL_TXT[k.estado] ?? ESTADOS_MATERIAL_TXT.a_estudar!)}</span>
                    </p>
                    <h3 className="font-display text-lg font-semibold">
                      {k.titulo}
                      {k.url && (
                        <a href={k.url} target="_blank" rel="noopener noreferrer nofollow" className="ml-2 inline-flex align-middle text-[color:var(--muted)]" aria-label={`${x(TA.abrir)}: ${k.titulo}`}>
                          <ExternalLink className="size-4" aria-hidden />
                        </a>
                      )}
                    </h3>
                    {k.fonte && <p className="text-xs text-[color:var(--muted)]">{k.fonte}</p>}
                    <p className="text-sm tabular-nums">
                      {k.feito}/{k.total} {unidade}
                      {ritmo !== null && (
                        <span className="text-[color:var(--muted)]">
                          {' · '}
                          {ritmo} {unidade} {x(TA.porDia)} {x(TA.ritmo)}
                        </span>
                      )}
                    </p>
                    <div className="h-1.5 bg-[color:var(--surface-raised)]" role="img" aria-label={`${k.feito}/${k.total}`}>
                      <div className="h-full bg-[color:var(--color-dado)]" style={{ width: `${(k.feito / k.total) * 100}%` }} />
                    </div>
                    {k.estado !== 'concluido' && (
                      <form action={registarSessao} className="mt-2 grid grid-cols-2 gap-3">
                        <input type="hidden" name="material_id" value={k.id} />
                        <Campo rotulo={`${x(TA.unidadesFeitas)} (${unidade})`} name="unidades" type="number" min={0} max={10000} defaultValue="0" inputMode="numeric" />
                        <Campo rotulo={x(TA.minutos)} name="minutos" type="number" min={0} max={1440} defaultValue="0" inputMode="numeric" />
                        <div className="col-span-2">
                          <Campo rotulo={x(TA.notaSessao)} name="nota" maxLength={500} />
                        </div>
                        <div className="col-span-2">
                          <Botao variante="linha">{x(TA.registar)}</Botao>
                        </div>
                      </form>
                    )}
                    <div className="mt-auto flex flex-wrap items-end gap-2 pt-2">
                      <form action={mudarEstadoMaterial} className="flex items-end gap-2">
                        <input type="hidden" name="id" value={k.id} />
                        <Escolha rotulo={x(TA.estado)} name="estado" defaultValue={k.estado} opcoes={ESTADOS_MATERIAL.map((v) => ({ valor: v, nome: x(ESTADOS_MATERIAL_TXT[v]!) }))} />
                        <Botao variante="linha">{x(TA.guardar)}</Botao>
                      </form>
                      <form action={apagarMaterial}>
                        <input type="hidden" name="id" value={k.id} />
                        <Botao variante="texto" aria-label={`${x(TA.apagar)}: ${k.titulo}`}>
                          <Trash2 className="size-4" aria-hidden />
                        </Botao>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <details className="mt-6 max-w-3xl border border-[color:var(--border)]" open={lista.length === 0}>
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-4 text-sm font-semibold">
              <Plus className="size-4" aria-hidden />
              {x(TA.novoMaterial)}
            </summary>
            <form action={criarMaterial} className="grid gap-4 p-4 pt-0 sm:grid-cols-6">
              <div className="sm:col-span-4">
                <Campo rotulo={x(TA.tituloMaterial)} name="titulo" required maxLength={160} />
              </div>
              <div className="sm:col-span-2">
                <Escolha rotulo={x(TA.tipo)} name="tipo" defaultValue="livro" opcoes={TIPOS_MATERIAL.map((v) => ({ valor: v, nome: x(TIPOS_MATERIAL_TXT[v]!) }))} />
              </div>
              <div className="sm:col-span-3">
                <Campo rotulo={x(TA.fonte)} name="fonte" maxLength={160} />
              </div>
              <div className="sm:col-span-3">
                <Campo rotulo={x(TA.url)} name="url" type="url" pattern="https://.*" maxLength={500} />
              </div>
              <div className="sm:col-span-2">
                <Campo rotulo={x(TA.total)} name="total" type="number" min={1} max={100000} required inputMode="numeric" />
              </div>
              <div className="sm:col-span-2">
                <Escolha rotulo={x(TA.unidade)} name="unidade" defaultValue="capitulos" opcoes={UNIDADES.map((v) => ({ valor: v, nome: x(UNIDADES_TXT[v]!) }))} />
              </div>
              <div className="sm:col-span-2">
                <Campo rotulo={x(TA.dataAlvo)} name="data_alvo" type="date" min={hoje} />
              </div>
              <div className="sm:col-span-6">
                <Botao>{x(TA.acrescentar)}</Botao>
              </div>
            </form>
          </details>
        </section>

        {/* Cartões */}
        <section id="cartoes" aria-labelledby="h-cart" className="mt-16 scroll-mt-24">
          <h2 id="h-cart" className={H2}>{x(TA.cartoes)}</h2>
          <form action={criarCartao} className="mt-6 grid max-w-3xl gap-4 border border-[color:var(--border)] p-4 sm:grid-cols-2">
            <Texto rotulo={x(TA.frente)} name="frente" required maxLength={500} rows={2} />
            <Texto rotulo={x(TA.verso)} name="verso" required maxLength={1000} rows={2} />
            <Escolha rotulo={x(TA.material)} name="material_id" defaultValue="" opcoes={[{ valor: '', nome: x(TA.nenhum) }, ...materiais.map((k) => ({ valor: k.id, nome: k.titulo }))]} />
            <div className="flex items-end">
              <Botao>
                <Plus className="size-4" aria-hidden />
                {x(TA.novoCartao)}
              </Botao>
            </div>
          </form>
          {cartoes.length > 0 && (
            <details className="mt-6 max-w-3xl">
              <summary className="min-h-11 cursor-pointer py-2 text-sm text-[color:var(--muted)]">
                {x(TA.todos)} ({cartoes.length})
              </summary>
              <ul className="mt-2 divide-y divide-[color:var(--border)] border-y border-[color:var(--border)]">
                {cartoes.slice(0, 200).map((k) => (
                  <li key={k.id} className="flex items-center gap-3 py-2 text-sm">
                    <span className="min-w-0 flex-1 truncate">{k.frente}</span>
                    <span className="text-xs whitespace-nowrap text-[color:var(--muted)] tabular-nums">
                      {x(TA.proxima)}: {k.proxima}
                    </span>
                    <form action={apagarCartao}>
                      <input type="hidden" name="id" value={k.id} />
                      <Botao variante="texto" aria-label={`${x(TA.apagar)}: ${k.frente.slice(0, 40)}`}>
                        <Trash2 className="size-4" aria-hidden />
                      </Botao>
                    </form>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      </div>
    </Casca>
  );
}
