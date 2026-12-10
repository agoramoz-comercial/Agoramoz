import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Lock, Trash2, Users } from 'lucide-react';
import { Aviso, Campo, Casca, Escolha } from '@/components/matrix/app/Casca';
import { Botao } from '@/components/matrix/app/Botao';
import { Navegacao } from '@/components/matrix/app/Navegacao';
import { EmBreve, MensagemErro, SEM_INDICE, um, type Procura } from '@/components/matrix/app/comum';
import { contasLigadas, idiomaDoVisitante, pessoaActual } from '@/lib/matrix/app/supabase';
import { T, tt } from '@/lib/matrix/app/textos';
import { TIPOS_DIARIO_TXT, TRADICOES_TXT, TV } from '@/lib/matrix/app/textos-vida';
import { diaNoFuso } from '@/lib/matrix/app/validacao';
import {
  aceitarConvite,
  apagarDiario,
  criarConvite,
  guardarEspiritual,
  partilharObjetivo,
  registarDiario,
  terminarParceria,
} from '@/lib/matrix/app/vida-acoes';
import { TIPOS_DIARIO, TRADICOES } from '@/lib/matrix/app/vida-validacao';
import { cn } from '@/lib/utils/cn';

export const metadata: Metadata = { title: 'Vida · Made In Mindset', ...SEM_INDICE, referrer: 'no-referrer' };
export const dynamic = 'force-dynamic';

const H2 = 'font-display text-2xl font-semibold tracking-[-0.02em]';

interface Espiritual {
  tradicao: string | null;
  horarios: string[];
  plano_leitura: string | null;
}
interface Entrada {
  id: string;
  dia: string;
  tipo: string;
  texto: string | null;
}
interface Parceria {
  a: string;
  b: string | null;
  estado: string;
  expira_em: string;
}
interface Partilhado {
  id: string;
  titulo: string;
  criterio: string | null;
  estado: string;
  total: number;
  feitas: number;
}

export default async function Vida({ searchParams }: { searchParams: Procura }) {
  if (!contasLigadas()) return <EmBreve idioma={await idiomaDoVisitante()} />;
  const actual = await pessoaActual();
  if (!actual) redirect('/matrix/entrar');
  const { pessoa, supabase } = actual;
  const idioma = pessoa.idioma;
  const x = (b: { pt: string; en: string }) => tt(b, idioma);
  const hoje = diaNoFuso(new Date(), pessoa.fuso);

  const [e, d, p, nome, dele, meus] = await Promise.all([
    supabase.from('matrix_espiritual').select('tradicao,horarios,plano_leitura').maybeSingle(),
    supabase.from('matrix_diario_espiritual').select('id,dia,tipo,texto').order('dia', { ascending: false }).order('criado_em', { ascending: false }).limit(60),
    supabase.from('matrix_parcerias').select('a,b,estado,expira_em').neq('estado', 'terminada').limit(5),
    supabase.rpc('matrix_parceiro'),
    supabase.rpc('matrix_objetivos_partilhados'),
    supabase.from('matrix_objetivos').select('id,titulo,estado,partilhado').neq('estado', 'CANCELLED').order('prioridade').limit(200),
  ]);
  const falhou = [e, d, p, nome, dele, meus].some((q) => q.error);
  const esp = (e.data as Espiritual | null) ?? { tradicao: null, horarios: [], plano_leitura: null };
  const diario = (d.data ?? []) as Entrada[];
  const parcerias = (p.data ?? []) as Parceria[];
  const activa = parcerias.find((k) => k.estado === 'ativa');
  const pendente = parcerias.find((k) => k.estado === 'pendente' && k.a === pessoa.id && k.expira_em > new Date().toISOString());
  const parceiro = ((nome.data ?? []) as { nome: string; desde: string }[])[0];
  const partilhadosDele = (dele.data ?? []) as Partilhado[];
  const osMeus = (meus.data ?? []) as { id: string; titulo: string; estado: string; partilhado: boolean }[];
  const registadosHoje = new Set(diario.filter((k) => k.dia === hoje).map((k) => k.tipo));
  const sp = await searchParams;
  const codigo = um(sp.codigo).replace(/[^0-9A-F]/g, '').slice(0, 12);
  const dataLocal = (iso: string) => new Intl.DateTimeFormat(idioma === 'en' ? 'en-GB' : 'pt-PT', { dateStyle: 'medium', timeZone: pessoa.fuso }).format(new Date(iso));

  return (
    <Casca>
      <div lang={idioma === 'en' ? 'en' : 'pt-PT'}>
        <Navegacao actual="/matrix/app/vida" idioma={idioma} />
        <h1 className="font-display text-[length:var(--text-h2)] leading-[var(--leading-heading)] font-semibold tracking-[var(--tracking-heading)]">{x(TV.titulo)}</h1>
        <p className="mt-3 max-w-2xl text-sm text-[color:var(--muted)]">{x(TV.lead)}</p>
        <div className="mt-6">
          <MensagemErro erro={um(sp.erro)} idioma={idioma} />
          {falhou && <Aviso tipo="erro">{x(T.erros.sistema)}</Aviso>}
        </div>

        <div className="mt-6 grid gap-14 lg:grid-cols-2">
          {/* Espiritualidade */}
          <section id="espiritualidade" aria-labelledby="h-esp" className="scroll-mt-24">
            <h2 id="h-esp" className={cn(H2, 'flex items-center gap-2')}>
              <Lock className="size-5" aria-hidden />
              {x(TV.espiritualidade)}
            </h2>
            <p className="mt-2 text-xs text-[color:var(--muted)]">{x(TV.espiritualidadeLead)}</p>

            {esp.horarios.length > 0 && (
              <p className="mt-4 text-sm">
                <span className="font-semibold">{x(TV.hoje)}:</span> {esp.horarios.join(' · ')}
              </p>
            )}
            {esp.plano_leitura && <p className="mt-1 text-sm text-[color:var(--muted)]">{esp.plano_leitura}</p>}

            <h3 className="mt-6 font-semibold">{x(TV.diario)}</h3>
            <ol className="mt-3 flex flex-wrap gap-2">
              {TIPOS_DIARIO.map((t) => (
                <li key={t}>
                  <span className={cn('inline-flex min-h-8 items-center border px-3 text-xs', registadosHoje.has(t) ? 'border-[color:var(--color-dado)] bg-[color:var(--color-dado)] text-white' : 'border-[color:var(--border)] text-[color:var(--muted)]')}>
                    {registadosHoje.has(t) && '✓ '}
                    {x(TIPOS_DIARIO_TXT[t]!)}
                  </span>
                </li>
              ))}
            </ol>
            <form action={registarDiario} className="mt-4 grid gap-3 border border-[color:var(--border)] p-4 sm:grid-cols-3">
              <Escolha rotulo={x(TV.registar)} name="tipo" defaultValue="gratidao" opcoes={TIPOS_DIARIO.map((t) => ({ valor: t, nome: x(TIPOS_DIARIO_TXT[t]!) }))} />
              <div className="sm:col-span-2">
                <Campo rotulo={x(TV.texto)} name="texto" maxLength={2000} />
              </div>
              <div className="sm:col-span-3">
                <Botao variante="linha">{x(TV.registar)}</Botao>
              </div>
            </form>
            {diario.length === 0 ? (
              <p className="mt-4 text-sm text-[color:var(--muted)]">{x(TV.diarioVazio)}</p>
            ) : (
              <ul className="mt-4 divide-y divide-[color:var(--border)] border-y border-[color:var(--border)]">
                {diario.slice(0, 20).map((k) => (
                  <li key={k.id} className="flex items-start gap-3 py-2 text-sm">
                    <span className="w-24 shrink-0 text-[color:var(--muted)] tabular-nums">{k.dia}</span>
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold">{x(TIPOS_DIARIO_TXT[k.tipo] ?? TIPOS_DIARIO_TXT.reflexao!)}</span>
                      {k.texto && <span className="block whitespace-pre-line text-[color:var(--muted)]">{k.texto}</span>}
                    </span>
                    <form action={apagarDiario}>
                      <input type="hidden" name="id" value={k.id} />
                      <Botao variante="texto" aria-label={`${x(TV.apagar)}: ${k.tipo} ${k.dia}`}>
                        <Trash2 className="size-4" aria-hidden />
                      </Botao>
                    </form>
                  </li>
                ))}
              </ul>
            )}

            <details className="mt-6 border border-[color:var(--border)]">
              <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-semibold">{x(TV.horarios)}</summary>
              <form action={guardarEspiritual} className="grid gap-4 p-4 pt-0">
                <Escolha
                  rotulo={x(TV.tradicao)}
                  name="tradicao"
                  defaultValue={esp.tradicao ?? ''}
                  opcoes={[{ valor: '', nome: x(TV.semResposta) }, ...TRADICOES.map((t) => ({ valor: t, nome: x(TRADICOES_TXT[t]!) }))]}
                />
                <Campo rotulo={x(TV.horarios)} ajuda={x(TV.horariosAjuda)} name="horarios" maxLength={200} defaultValue={esp.horarios.join(', ')} />
                <Campo rotulo={x(TV.planoLeitura)} ajuda={x(TV.planoAjuda)} name="plano_leitura" maxLength={300} defaultValue={esp.plano_leitura ?? ''} />
                <div>
                  <Botao variante="linha">{x(TV.guardar)}</Botao>
                </div>
              </form>
            </details>
          </section>

          {/* Life Partner */}
          <section id="parceiro" aria-labelledby="h-par" className="scroll-mt-24">
            <h2 id="h-par" className={cn(H2, 'flex items-center gap-2')}>
              <Users className="size-5" aria-hidden />
              {x(TV.parceiro)}
            </h2>
            <p className="mt-2 text-xs text-[color:var(--muted)]">{x(TV.parceiroLead)}</p>

            {activa && parceiro ? (
              <div className="mt-4">
                <p className="text-sm">
                  {x(TV.parceriaCom)} <span className="font-semibold">{parceiro.nome}</span>
                  {parceiro.desde && ` · ${x(TV.desde)} ${dataLocal(parceiro.desde)}`}
                </p>
                <h3 className="mt-6 font-semibold">{x(TV.partilhadosDele)}</h3>
                {partilhadosDele.length === 0 ? (
                  <p className="mt-2 text-sm text-[color:var(--muted)]">{x(TV.nenhumPartilhado)}</p>
                ) : (
                  <ul className="mt-3 space-y-3">
                    {partilhadosDele.map((k) => (
                      <li key={k.id} className="border-t border-[color:var(--border)] pt-3">
                        <p className="font-semibold">{k.titulo}</p>
                        {k.criterio && <p className="text-sm">{k.criterio}</p>}
                        <p className="text-xs text-[color:var(--muted)]">
                          {Number(k.feitas)}/{Number(k.total)} {x(TV.tarefas)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
                <form action={terminarParceria} className="mt-6">
                  <Botao variante="texto" className="px-0 text-[color:var(--color-signal-700)]">{x(TV.terminar)}</Botao>
                  <p className="text-xs text-[color:var(--muted)]">{x(TV.terminarAjuda)}</p>
                </form>
              </div>
            ) : (
              <div className="mt-4 space-y-6">
                {codigo ? (
                  <Aviso tipo="ok">
                    {x(TV.codigoGerado)} <span className="font-mono text-lg font-semibold tracking-widest select-all">{codigo}</span>
                  </Aviso>
                ) : pendente ? (
                  <p className="text-sm text-[color:var(--muted)]">{x(TV.pendente)}</p>
                ) : (
                  <p className="text-sm text-[color:var(--muted)]">{x(TV.semParceiro)}</p>
                )}
                <form action={criarConvite}>
                  <Botao variante="linha">{x(TV.criarConvite)}</Botao>
                </form>
                <form action={aceitarConvite} className="flex max-w-md items-end gap-2">
                  <div className="flex-1">
                    <Campo rotulo={`${x(TV.aceitar)}: ${x(TV.codigo)}`} name="codigo" required maxLength={20} autoComplete="off" />
                  </div>
                  <Botao>{x(TV.entrar)}</Botao>
                </form>
              </div>
            )}

            <h3 className="mt-8 font-semibold">{x(TV.osMeus)}</h3>
            {osMeus.length === 0 ? (
              <p className="mt-2 text-sm text-[color:var(--muted)]">{x(TV.semObjetivos)}</p>
            ) : (
              <ul className="mt-3 divide-y divide-[color:var(--border)] border-y border-[color:var(--border)]">
                {osMeus.map((k) => (
                  <li key={k.id} className="flex items-center gap-3 py-2 text-sm">
                    <span className="min-w-0 flex-1 truncate">{k.titulo}</span>
                    <span className={cn('text-xs', k.partilhado ? 'font-semibold text-[color:var(--color-dado)]' : 'text-[color:var(--muted)]')}>
                      {x(k.partilhado ? TV.partilhado : TV.naoPartilhado)}
                    </span>
                    <form action={partilharObjetivo}>
                      <input type="hidden" name="id" value={k.id} />
                      <input type="hidden" name="partilhado" value={k.partilhado ? '0' : '1'} />
                      <Botao variante="linha" className="min-h-9 px-3 text-xs">{x(k.partilhado ? TV.deixar : TV.partilhar)}</Botao>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </Casca>
  );
}
