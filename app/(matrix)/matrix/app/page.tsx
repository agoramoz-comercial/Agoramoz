import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Check, Download, LogOut, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { DIMENSOES, tx } from '@/content/matrix';
import { Aviso, Campo, Casca, Escolha, Texto } from '@/components/matrix/app/Casca';
import { FormDescoberta } from '@/components/matrix/app/FormDescoberta';
import { Navegacao } from '@/components/matrix/app/Navegacao';
import { Botao } from '@/components/matrix/app/Botao';
import { EmBreve, MensagemErro, SEM_INDICE, um, type Procura } from '@/components/matrix/app/comum';
import { apagarConta, sair } from '@/lib/matrix/app/conta';
import { guardarPerfil, guardarPreferencias } from '@/lib/matrix/app/preferencias';
import {
  alternarRegisto,
  alternarTarefa,
  apagarObjetivo,
  apagarTarefa,
  arquivarHabito,
  criarHabito,
  criarObjetivo,
  criarTarefa,
  guardarRevisao,
  mudarEstadoObjetivo,
} from '@/lib/matrix/app/dados';
import { montarAgenda, montarPainel, resumoSemana, type Habito, type Objetivo, type Registo, type Tarefa } from '@/lib/matrix/app/painel';
import { contasLigadas, idiomaDoVisitante, pessoaActual } from '@/lib/matrix/app/supabase';
import { CATEGORIAS, ESTADOS, T, tt } from '@/lib/matrix/app/textos';
import { diaNoFuso, inicioSemana, somarDias } from '@/lib/matrix/app/validacao';
import { maisBaixas } from '@/lib/matrix/avaliacao';
import { cn } from '@/lib/utils/cn';

/** Os fusos que o servidor conhece (MATRIX-65). */
const FUSOS: readonly string[] = Intl.supportedValuesOf('timeZone');

export const metadata: Metadata = { title: 'My Life Command Center · Made In Mindset', ...SEM_INDICE };
export const dynamic = 'force-dynamic';

const LIMITE_TAREFAS_FEITAS = 200;

interface Avaliacao {
  notas: Record<string, number>;
  prioridades: string[];
  criado_em: string;
}
interface Revisao {
  semana: string;
  correu_bem: string | null;
  travou: string | null;
  aprendi: string | null;
  foco: string | null;
  tarefas_feitas: number;
  habitos_feitos: number;
  habitos_meta: number;
}

export default async function Painel({ searchParams }: { searchParams: Procura }) {
  if (!contasLigadas()) return <EmBreve idioma={await idiomaDoVisitante()} />;
  const actual = await pessoaActual();
  if (!actual) redirect('/matrix/entrar');
  const { pessoa, supabase } = actual;
  const idioma = pessoa.idioma;
  const x = (b: { pt: string; en: string }) => tt(b, idioma);
  const hoje = diaNoFuso(new Date(), pessoa.fuso);

  // Tudo pela sessão da pessoa: a RLS da 0035 só devolve o que é dela.
  const [o, tp, tf, h, r, av, rv, pf] = await Promise.all([
    supabase.from('matrix_objetivos').select('id,titulo,categoria,criterio,prioridade,data_alvo,estado,criado_em').limit(200),
    supabase.from('matrix_tarefas').select('id,objetivo_id,titulo,data,feita_em,criado_em').is('feita_em', null).limit(1000),
    supabase
      .from('matrix_tarefas')
      .select('id,objetivo_id,titulo,data,feita_em,criado_em')
      .not('feita_em', 'is', null)
      .order('feita_em', { ascending: false })
      .limit(LIMITE_TAREFAS_FEITAS),
    supabase.from('matrix_habitos').select('id,objetivo_id,nome,motivo,gatilho,vezes_semana,activo').eq('activo', true).limit(100),
    supabase.from('matrix_habitos_registos').select('habito_id,dia').gte('dia', somarDias(hoje, -6)).limit(1000),
    supabase.from('matrix_avaliacoes').select('notas,prioridades,criado_em').order('criado_em', { ascending: false }).limit(1),
    supabase
      .from('matrix_revisoes')
      .select('semana,correu_bem,travou,aprendi,foco,tarefas_feitas,habitos_feitos,habitos_meta')
      .order('semana', { ascending: false })
      .limit(6),
    supabase.from('matrix_preferencias').select('lembrete_diario,lembrete_semanal').maybeSingle(),
  ]);
  const falhou = [o, tp, tf, h, r, av, rv, pf].some((q) => q.error);
  const prefs = (pf.data as { lembrete_diario: boolean; lembrete_semanal: boolean } | null) ?? { lembrete_diario: false, lembrete_semanal: false };
  const p = montarPainel(
    {
      objetivos: (o.data ?? []) as Objetivo[],
      tarefas: [...((tp.data ?? []) as Tarefa[]), ...((tf.data ?? []) as Tarefa[])],
      habitos: (h.data ?? []) as Habito[],
      registos: (r.data ?? []) as Registo[],
    },
    hoje,
    (iso) => diaNoFuso(new Date(iso), pessoa.fuso),
  );
  const dataCurta = (d: string) =>
    new Intl.DateTimeFormat(idioma === 'en' ? 'en-GB' : 'pt-PT', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
      new Date(`${d}T00:00:00Z`),
    );
  const diaDe = (iso: string) => diaNoFuso(new Date(iso), pessoa.fuso);
  const avaliacao = ((av.data ?? [])[0] as Avaliacao | undefined) ?? null;
  const agenda = montarAgenda((tp.data ?? []) as Tarefa[], hoje);
  const segunda = inicioSemana(hoje);
  const revisoes = (rv.data ?? []) as Revisao[];
  const revisaoActual = revisoes.find((v) => v.semana === segunda) ?? null;
  const anteriores = revisoes.filter((v) => v.semana !== segunda);
  const semanaAgora = resumoSemana(
    { tarefas: (tf.data ?? []) as Tarefa[], habitos: (h.data ?? []) as Habito[], registos: (r.data ?? []) as Registo[] },
    segunda,
    diaDe,
  );
  const idsDimensoes = DIMENSOES.map((d) => d.id);
  const foco = avaliacao
    ? avaliacao.prioridades.length > 0
      ? avaliacao.prioridades
      : maisBaixas({ notas: avaliacao.notas, prioridades: [] }, idsDimensoes)
    : [];
  const sp = await searchParams;
  const dataLonga = new Intl.DateTimeFormat(idioma === 'en' ? 'en-GB' : 'pt-PT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: pessoa.fuso,
  }).format(new Date());
  const diaCurto = (d: string) =>
    new Intl.DateTimeFormat(idioma === 'en' ? 'en-GB' : 'pt-PT', { weekday: 'narrow', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
  const opcoesObjetivo = [{ valor: '', nome: x(T.nenhum) }, ...p.objetivos.filter((ob) => ob.estado !== 'CANCELLED').map((ob) => ({ valor: ob.id, nome: ob.titulo }))];
  const nomeCategoria = (id: string) => x(CATEGORIAS.find(([c]) => c === id)?.[1] ?? CATEGORIAS[10][1]);

  return (
    <Casca
      direita={
        <div className="flex items-center gap-1">
          <a href="/matrix/app/exportar" download className="inline-flex min-h-11 items-center gap-2 px-2 text-sm text-[color:var(--muted)] hover:text-[color:var(--on-surface)]">
            <Download className="size-4" aria-hidden />
            <span className="hidden sm:inline">{x(T.exportar)}</span>
          </a>
          <form action={sair}>
            <Botao variante="linha">
              <LogOut className="size-4" aria-hidden />
              {x(T.sair)}
            </Botao>
          </form>
        </div>
      }
    >
      <div lang={idioma === 'en' ? 'en' : 'pt-PT'}>
        <Navegacao actual="/matrix/app" idioma={idioma} />
        <p className="rule-label text-[color:var(--muted)]">{dataLonga}</p>
        <h1 className="font-display mt-2 text-[length:var(--text-h2)] leading-[var(--leading-heading)] font-semibold tracking-[var(--tracking-heading)]">
          {x(T.ola)}, {pessoa.nome}.
        </h1>
        <div className="mt-6">
          <MensagemErro erro={um(sp.erro)} idioma={idioma} />
          {falhou && <Aviso tipo="erro">{x(T.erros.sistema)}</Aviso>}
          {um(sp.aviso) === 'lembretes' && <Aviso tipo="ok">{x(T.lembretesGuardados)}</Aviso>}
          {um(sp.aviso) === 'perfil' && <Aviso tipo="ok">{x(T.perfilGuardado)}</Aviso>}
        </div>

        {!avaliacao && !falhou && (
          <section id="descoberta" aria-labelledby="h-descoberta" className="mt-8 scroll-mt-24 border border-[color:var(--on-surface)] p-5 sm:p-8">
            <h2 id="h-descoberta" className="font-display text-2xl font-semibold tracking-[-0.02em]">{x(T.descoberta)}</h2>
            <p className="mt-2 max-w-2xl text-sm text-[color:var(--muted)]">{x(T.descobertaLead)}</p>
            <div className="mt-6 max-w-2xl">
              <FormDescoberta idioma={idioma} inicial={null} />
            </div>
          </section>
        )}

        {/* Progresso: só contagens reais */}
        <section aria-labelledby="h-progresso" className="mt-8">
          <h2 id="h-progresso" className="sr-only">{x(T.progresso)}</h2>
          <dl className="grid grid-cols-3 gap-px border border-[color:var(--border)] bg-[color:var(--border)]">
            {[
              [x(T.objetivosActivos), String(p.numeros.objetivosActivos)],
              [x(T.tarefasSemana), String(p.numeros.tarefasSemana)],
              [x(T.habitosHoje), `${p.numeros.habitosHoje}/${p.numeros.habitosTotal}`],
            ].map(([rotulo, valor]) => (
              <div key={rotulo} className="bg-[color:var(--surface)] p-4 sm:p-6">
                <dt className="text-xs text-[color:var(--muted)] sm:text-sm">{rotulo}</dt>
                <dd className="numeral mt-2 text-3xl tabular-nums sm:text-4xl">{valor}</dd>
              </div>
            ))}
          </dl>
        </section>

        <div className="mt-12 grid gap-12 lg:grid-cols-12">
          {/* Missão de hoje */}
          <section id="hoje" aria-labelledby="h-hoje" className="scroll-mt-24 lg:col-span-7">
            <h2 id="h-hoje" className="font-display text-2xl font-semibold tracking-[-0.02em]">{x(T.missao)}</h2>
            {p.missao.length === 0 ? (
              <p className="mt-4 text-sm text-[color:var(--muted)]">{x(T.missaoVazia)}</p>
            ) : (
              <ul className="mt-4 divide-y divide-[color:var(--border)] border-y border-[color:var(--border)]">
                {p.missao.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 py-2">
                    <form action={alternarTarefa}>
                      <input type="hidden" name="id" value={t.id} />
                      <input type="hidden" name="feita" value="0" />
                      <Botao variante="linha" aria-label={`${x(T.concluir)}: ${t.titulo}`} className="size-11 px-0">
                        <Check className="size-4" aria-hidden />
                      </Botao>
                    </form>
                    <div className="min-w-0 flex-1">
                      <p className="truncate">{t.titulo}</p>
                      <p className="text-xs text-[color:var(--muted)]">
                        {t.data ? t.data : x(T.semData)}
                        {t.atrasada && <span className="ml-2 font-semibold text-[color:var(--color-signal-700)]">{x(T.atrasada)}</span>}
                        {t.objetivo_id && <span className="ml-2">· {p.objetivos.find((ob) => ob.id === t.objetivo_id)?.titulo}</span>}
                      </p>
                    </div>
                    <form action={apagarTarefa}>
                      <input type="hidden" name="id" value={t.id} />
                      <Botao variante="texto" aria-label={`${x(T.apagar)}: ${t.titulo}`}>
                        <Trash2 className="size-4" aria-hidden />
                      </Botao>
                    </form>
                  </li>
                ))}
              </ul>
            )}

            <form action={criarTarefa} className="mt-6 grid gap-4 border border-[color:var(--border)] p-4 sm:grid-cols-6">
              <div className="sm:col-span-6">
                <Campo rotulo={x(T.tituloTarefa)} name="titulo" required maxLength={200} />
              </div>
              <div className="sm:col-span-2">
                <Campo rotulo={x(T.data)} name="data" type="date" defaultValue={hoje} />
              </div>
              <div className="sm:col-span-4">
                <Escolha rotulo={x(T.objetivo)} name="objetivo_id" defaultValue="" opcoes={opcoesObjetivo} />
              </div>
              <div className="sm:col-span-6">
                <Botao>
                  <Plus className="size-4" aria-hidden />
                  {x(T.novaTarefa)}
                </Botao>
              </div>
            </form>

            {p.feitasHoje.length > 0 && (
              <details className="mt-6">
                <summary className="min-h-11 cursor-pointer py-2 text-sm text-[color:var(--muted)]">
                  {x(T.feitasHoje)} ({p.feitasHoje.length})
                </summary>
                <ul className="mt-2 space-y-1">
                  {p.feitasHoje.map((t) => (
                    <li key={t.id} className="flex items-center gap-3 text-sm">
                      <span className="flex-1 text-[color:var(--muted)] line-through">{t.titulo}</span>
                      <form action={alternarTarefa}>
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="feita" value="1" />
                        <Botao variante="texto">
                          <RotateCcw className="size-3.5" aria-hidden />
                          {x(T.reabrir)}
                        </Botao>
                      </form>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>

          {/* Hábitos */}
          <section id="habitos" aria-labelledby="h-habitos" className="scroll-mt-24 lg:col-span-5">
            <h2 id="h-habitos" className="font-display text-2xl font-semibold tracking-[-0.02em]">{x(T.habitos)}</h2>
            <p className="mt-2 text-xs text-[color:var(--muted)]">{x(T.recuperacao)}</p>
            {p.habitos.length === 0 ? (
              <p className="mt-4 text-sm text-[color:var(--muted)]">{x(T.habitosVazio)}</p>
            ) : (
              <ul className="mt-4 space-y-5">
                {p.habitos.map((hb) => (
                  <li key={hb.id} className="border-t border-[color:var(--border)] pt-4">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="font-semibold">{hb.nome}</p>
                      <p className="text-xs whitespace-nowrap text-[color:var(--muted)] tabular-nums">
                        {hb.naSemana}/{hb.vezes_semana} {x(T.estaSemana)}
                      </p>
                    </div>
                    {hb.gatilho && <p className="mt-1 text-xs text-[color:var(--muted)]">{x(T.gatilho)}: {hb.gatilho}</p>}
                    <ol className="mt-3 flex gap-1.5">
                      {p.dias.map((d) => {
                        const feito = hb.dias[d] === true;
                        return (
                          <li key={d}>
                            <form action={alternarRegisto}>
                              <input type="hidden" name="habito_id" value={hb.id} />
                              <input type="hidden" name="dia" value={d} />
                              <input type="hidden" name="feito" value={feito ? '1' : '0'} />
                              <Botao
                                variante="texto"
                                aria-pressed={feito}
                                aria-label={`${hb.nome} · ${d}`}
                                className={cn(
                                  'size-11 flex-col gap-0 border px-0 text-[0.625rem] leading-none',
                                  feito
                                    ? 'border-[color:var(--color-dado)] bg-[color:var(--color-dado)] text-white hover:text-white'
                                    : 'border-[color:var(--border)]',
                                  d === p.hoje && !feito && 'border-[color:var(--on-surface)]',
                                )}
                              >
                                <span>{diaCurto(d)}</span>
                                <span className="mt-0.5 text-xs">{feito ? '✓' : d.slice(8)}</span>
                              </Botao>
                            </form>
                          </li>
                        );
                      })}
                    </ol>
                    <form action={arquivarHabito} className="mt-1">
                      <input type="hidden" name="id" value={hb.id} />
                      <Botao variante="texto" className="px-0 text-xs">{x(T.arquivar)}</Botao>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <details className="mt-6 border border-[color:var(--border)]">
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-4 text-sm font-semibold">
                <Plus className="size-4" aria-hidden />
                {x(T.novoHabito)}
              </summary>
              <form action={criarHabito} className="grid gap-4 p-4 pt-0">
                <Campo rotulo={x(T.nomeHabito)} name="nome" required maxLength={120} />
                <Escolha
                  rotulo={x(T.vezesSemana)}
                  name="vezes_semana"
                  defaultValue="7"
                  opcoes={[7, 6, 5, 4, 3, 2, 1].map((n) => ({ valor: String(n), nome: String(n) }))}
                />
                <Campo rotulo={x(T.gatilho)} name="gatilho" maxLength={200} />
                <Campo rotulo={x(T.motivo)} name="motivo" maxLength={300} />
                <Escolha rotulo={x(T.objetivo)} name="objetivo_id" defaultValue="" opcoes={opcoesObjetivo} />
                <div>
                  <Botao>{x(T.acrescentar)}</Botao>
                </div>
              </form>
            </details>
          </section>
        </div>

        {/* Objetivos */}
        <section id="objetivos" aria-labelledby="h-objetivos" className="mt-16 scroll-mt-24">
          <h2 id="h-objetivos" className="font-display text-2xl font-semibold tracking-[-0.02em]">{x(T.objetivos)}</h2>
          <p className="mt-2 text-xs text-[color:var(--muted)]">{x(T.verificadoAviso)}</p>
          {p.objetivos.length === 0 ? (
            <p className="mt-4 text-sm text-[color:var(--muted)]">{x(T.objetivosVazio)}</p>
          ) : (
            <ul className="mt-6 grid gap-px border border-[color:var(--border)] bg-[color:var(--border)] md:grid-cols-2">
              {p.objetivos.map((ob) => (
                <li key={ob.id} className="flex flex-col gap-3 bg-[color:var(--surface)] p-5">
                  <p className="rule-label flex justify-between gap-2 text-[color:var(--muted)]">
                    <span>{nomeCategoria(ob.categoria)}</span>
                    <span>
                      {x(T.prioridade)} {ob.prioridade}
                    </span>
                  </p>
                  <h3 className={cn('font-display text-lg font-semibold', ob.estado === 'CANCELLED' && 'line-through opacity-60')}>{ob.titulo}</h3>
                  {ob.criterio && <p className="text-sm">{ob.criterio}</p>}
                  <p className="text-xs text-[color:var(--muted)]">
                    {ob.feitas}/{ob.total} {x(T.tarefasConcluidas)}
                    {ob.data_alvo && ` · ${x(T.dataAlvo)}: ${ob.data_alvo}`}
                  </p>
                  {ob.total > 0 && (
                    <div className="h-1.5 bg-[color:var(--surface-raised)]" role="img" aria-label={`${ob.feitas}/${ob.total}`}>
                      <div className="h-full bg-[color:var(--color-dado)]" style={{ width: `${(ob.feitas / ob.total) * 100}%` }} />
                    </div>
                  )}
                  <div className="mt-auto flex flex-wrap items-end gap-2 pt-2">
                    <form action={mudarEstadoObjetivo} className="flex items-end gap-2">
                      <input type="hidden" name="id" value={ob.id} />
                      <Escolha
                        rotulo={x(T.estado)}
                        name="estado"
                        defaultValue={ob.estado}
                        opcoes={ESTADOS.map(([v, n]) => ({ valor: v, nome: x(n) }))}
                      />
                      <Botao variante="linha">{x(T.guardar)}</Botao>
                    </form>
                    <form action={apagarObjetivo} title={x(T.apagarObjetivoAviso)}>
                      <input type="hidden" name="id" value={ob.id} />
                      <Botao variante="texto" aria-label={`${x(T.apagar)}: ${ob.titulo}`}>
                        <Trash2 className="size-4" aria-hidden />
                      </Botao>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <details className="mt-6 border border-[color:var(--border)]" open={p.objetivos.length === 0}>
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-4 text-sm font-semibold">
              <Plus className="size-4" aria-hidden />
              {x(T.novoObjetivo)}
            </summary>
            <form action={criarObjetivo} className="grid gap-4 p-4 pt-0 sm:grid-cols-6">
              <div className="sm:col-span-4">
                <Campo rotulo={x(T.tituloObjetivo)} name="titulo" required maxLength={140} />
              </div>
              <div className="sm:col-span-2">
                <Escolha rotulo={x(T.categoria)} name="categoria" defaultValue="outro" opcoes={CATEGORIAS.map(([v, n]) => ({ valor: v, nome: x(n) }))} />
              </div>
              <div className="sm:col-span-6">
                <Campo rotulo={x(T.criterio)} ajuda={x(T.criterioAjuda)} name="criterio" maxLength={300} />
              </div>
              <div className="sm:col-span-2">
                <Escolha rotulo={x(T.prioridade)} name="prioridade" defaultValue="2" opcoes={['1', '2', '3'].map((v) => ({ valor: v, nome: v }))} />
              </div>
              <div className="sm:col-span-2">
                <Campo rotulo={x(T.dataAlvo)} name="data_alvo" type="date" min={hoje} />
              </div>
              <div className="flex items-end sm:col-span-2">
                <Botao>{x(T.acrescentar)}</Botao>
              </div>
            </form>
          </details>
        </section>


        {/* Próximos 7 dias */}
        <section id="agenda" aria-labelledby="h-agenda" className="mt-16 scroll-mt-24">
          <h2 id="h-agenda" className="font-display text-2xl font-semibold tracking-[-0.02em]">{x(T.semana)}</h2>
          <ol className="mt-6 grid gap-px border border-[color:var(--border)] bg-[color:var(--border)] sm:grid-cols-7">
            {agenda.dias.map((d) => (
              <li key={d.dia} className="bg-[color:var(--surface)] p-3 sm:min-h-32">
                <p className="rule-label text-[color:var(--muted)]">{dataCurta(d.dia)}</p>
                {d.tarefas.length === 0 ? (
                  <p className="mt-2 text-xs text-[color:var(--muted)]">{x(T.semanaVazia)}</p>
                ) : (
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {d.tarefas.map((t) => (
                      <li key={t.id} className="break-words">{t.titulo}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
          {agenda.depois > 0 && (
            <p className="mt-3 text-xs text-[color:var(--muted)]">
              {x(T.maisTarde)}: {agenda.depois}
            </p>
          )}
        </section>

        {/* Revisão semanal */}
        <section id="revisao" aria-labelledby="h-revisao" className="mt-16 scroll-mt-24">
          <h2 id="h-revisao" className="font-display text-2xl font-semibold tracking-[-0.02em]">{x(T.revisao)}</h2>
          <p className="mt-2 max-w-2xl text-sm text-[color:var(--muted)]">{x(T.revisaoLead)}</p>
          <p className="mt-4 text-sm">
            <span className="font-semibold">
              {x(T.semanaDe)} {dataCurta(segunda)}
            </span>
            <span className="text-[color:var(--muted)]">
              {' · '}
              {semanaAgora.tarefas_feitas} {x(T.tarefasFeitas)} · {semanaAgora.habitos_feitos}/{semanaAgora.habitos_meta} {x(T.diasHabito)}
            </span>
          </p>
          {revisaoActual && <p className="mt-3 text-xs text-[color:var(--muted)]">{x(T.revisaoGuardada)}</p>}
          <form action={guardarRevisao} className="mt-4 grid max-w-3xl gap-4 sm:grid-cols-2">
            <Texto rotulo={x(T.correuBem)} name="correu_bem" maxLength={1000} defaultValue={revisaoActual?.correu_bem ?? ''} />
            <Texto rotulo={x(T.travou)} name="travou" maxLength={1000} defaultValue={revisaoActual?.travou ?? ''} />
            <Texto rotulo={x(T.aprendi)} name="aprendi" maxLength={1000} defaultValue={revisaoActual?.aprendi ?? ''} />
            <Texto rotulo={x(T.foco)} name="foco" maxLength={300} defaultValue={revisaoActual?.foco ?? ''} />
            <div className="sm:col-span-2">
              <Botao>{x(T.guardarRevisao)}</Botao>
            </div>
          </form>
          {anteriores.length > 0 && (
            <details className="mt-6 max-w-3xl">
              <summary className="min-h-11 cursor-pointer py-2 text-sm text-[color:var(--muted)]">
                {x(T.revisoesAnteriores)} ({anteriores.length})
              </summary>
              <ul className="mt-2 space-y-4">
                {anteriores.map((v) => (
                  <li key={v.semana} className="border-t border-[color:var(--border)] pt-3 text-sm">
                    <p className="font-semibold">
                      {x(T.semanaDe)} {dataCurta(v.semana)}
                      <span className="font-normal text-[color:var(--muted)]">
                        {' · '}
                        {v.tarefas_feitas} {x(T.tarefasFeitas)} · {v.habitos_feitos}/{v.habitos_meta} {x(T.diasHabito)}
                      </span>
                    </p>
                    {(
                      [
                        [T.correuBem, v.correu_bem],
                        [T.travou, v.travou],
                        [T.aprendi, v.aprendi],
                        [T.foco, v.foco],
                      ] as const
                    )
                      .filter(([, valor]) => valor)
                      .map(([rotulo, valor]) => (
                        <p key={rotulo.pt} className="mt-1 whitespace-pre-line">
                          <span className="text-[color:var(--muted)]">{x(rotulo)}:</span> {valor}
                        </p>
                      ))}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>

        {/* Descoberta guardada */}
        {avaliacao && (
          <section id="descoberta" aria-labelledby="h-descoberta" className="mt-16 scroll-mt-24">
            <h2 id="h-descoberta" className="font-display text-2xl font-semibold tracking-[-0.02em]">{x(T.descoberta)}</h2>
            <p className="mt-2 text-xs text-[color:var(--muted)]">
              {x(T.avaliadoEm)} {dataCurta(diaDe(avaliacao.criado_em))}
              {avaliacao.prioridades.length === 0 && ` · ${x(T.semPrioridades)}`}
            </p>
            <ul
              className={cn(
                'mt-6 grid gap-px border border-[color:var(--border)] bg-[color:var(--border)]',
                foco.length === 2 && 'md:grid-cols-2',
                foco.length >= 3 && 'md:grid-cols-3',
              )}
            >
              {foco.map((id) => {
                const d = DIMENSOES.find((dim) => dim.id === id);
                if (!d) return null;
                const accao = tx(d.primeiraAccao, idioma);
                return (
                  <li key={id} className="flex flex-col gap-3 bg-[color:var(--surface)] p-5">
                    <p className="rule-label flex justify-between gap-2 text-[color:var(--muted)]">
                      <span>{tx(d.nome, idioma)}</span>
                      <span className="tabular-nums">{avaliacao.notas[id]}/10</span>
                    </p>
                    <p className="text-sm">
                      <span className="font-semibold">{x(T.primeiroPasso)}:</span> {accao}
                    </p>
                    <form action={criarTarefa} className="mt-auto pt-2">
                      <input type="hidden" name="titulo" value={accao.slice(0, 200)} />
                      <input type="hidden" name="data" value={hoje} />
                      <Botao variante="linha">
                        <Plus className="size-4" aria-hidden />
                        {x(T.porNaMissao)}
                      </Botao>
                    </form>
                  </li>
                );
              })}
            </ul>
            <details className="mt-6 max-w-2xl">
              <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{x(T.refazer)}</summary>
              <div className="mt-3">
                <FormDescoberta idioma={idioma} inicial={{ notas: avaliacao.notas, prioridades: avaliacao.prioridades }} />
              </div>
            </details>
          </section>
        )}

        {/* Conta */}
        <section id="conta" aria-labelledby="h-conta" className="mt-20 scroll-mt-24 border-t border-[color:var(--border)] pt-8">
          <h2 id="h-conta" className="font-display text-xl font-semibold">{x(T.conta)}</h2>
          <p className="mt-2 text-sm text-[color:var(--muted)]">{pessoa.email}</p>
          <form id="perfil" action={guardarPerfil} className="mt-8 grid max-w-xl scroll-mt-24 gap-4">
            <h3 className="font-semibold">{x(T.perfil)}</h3>
            <p className="-mt-2 text-sm text-[color:var(--muted)]">{x(T.perfilLead)}</p>
            <Campo rotulo={x(T.nome)} name="nome" required maxLength={80} defaultValue={pessoa.nome} autoComplete="name" />
            <Escolha rotulo={x(T.idiomaPreferido)} name="idioma" defaultValue={idioma} opcoes={[{ valor: 'pt', nome: 'Português' }, { valor: 'en', nome: 'English' }]} />
            <Escolha rotulo={x(T.fuso)} name="fuso" defaultValue={pessoa.fuso} opcoes={(FUSOS.includes(pessoa.fuso) ? FUSOS : [pessoa.fuso, ...FUSOS]).map((f) => ({ valor: f, nome: f.replace(/_/g, ' ') }))} />
            <div>
              <Botao variante="linha">{x(T.guardar)}</Botao>
            </div>
          </form>
          <form id="lembretes" action={guardarPreferencias} className="mt-8 max-w-xl scroll-mt-24 space-y-3">
            <h3 className="font-semibold">{x(T.lembretes)}</h3>
            <p className="text-sm text-[color:var(--muted)]">{x(T.lembretesLead)}</p>
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" name="lembrete_diario" defaultChecked={prefs.lembrete_diario} className="size-4" />
              {x(T.lembreteDiario)}
            </label>
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" name="lembrete_semanal" defaultChecked={prefs.lembrete_semanal} className="size-4" />
              {x(T.lembreteSemanal)}
            </label>
            <Botao variante="linha">{x(T.guardar)}</Botao>
          </form>
          <details className="mt-6 max-w-md">
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-[color:var(--color-signal-700)]">{x(T.apagarConta)}</summary>
            <form action={apagarConta} className="mt-3 space-y-4">
              <p className="text-sm">{x(T.apagarContaTexto)}</p>
              <Campo rotulo={x(T.palavraApagar)} name="confirmacao" required autoComplete="off" maxLength={10} />
              <Botao variante="sinal">{x(T.apagarConta)}</Botao>
            </form>
          </details>
        </section>
      </div>
    </Casca>
  );
}
