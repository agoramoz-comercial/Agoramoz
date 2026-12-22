import Link from 'next/link';
import { FiltrosPilula } from '@/components/admin/FiltrosPilula';
import { EscolherLinha, GerirDiagnosticos } from '@/components/admin/diagnosticos/GerirDiagnosticos';
import { Feedback } from '@/components/admin/Feedback';
import { MemoriaLista } from '@/components/admin/MemoriaLista';
import {
  AdminHeading,
  DataHora,
  DataTable,
  EmptyState,
  Pagination,
  StateBadge,
} from '@/components/admin/primitives';
import { DIAGNOSTIC_STATES } from '@/lib/diagnostic/types';
import { CLASSIFICACAO, ESTADO_DIAGNOSTICO, ESTADOS_POR_REVER, POR_REVER } from '@/lib/admin/labels';
import { accoesDaVista, CANCELADOS, diasRestantes, lerFeito, MOTIVOS_CANCELAR, RECICLAGEM, type MotivoCancelar, type VistaDiagnosticos } from '@/lib/admin/diagnosticos-gestao';
import { fatiar, intervalo } from '@/lib/admin/paginacao';
import { createSessionClient } from '@/lib/auth/client';
import { requireStaff } from '@/lib/auth/session';

export const metadata = { title: 'Diagnósticos' };

interface Linha {
  id: string;
  state: string;
  score: number;
  tier: string;
  created_at: string;
  arquivado_motivo?: MotivoCancelar | null;
  apagado_em?: string;
  com_oportunidade?: boolean;
  responses: { contacts: { name: string; email: string } | null } | null;
}

export default async function DiagnosticosPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string; pagina?: string; ok?: string; erro?: string }>;
}) {
  const sessao = await requireStaff();
  const { estado, pagina: paginaBruta, ok, erro } = await searchParams;
  const { pagina, de, ate } = intervalo(paginaBruta);

  // Só um valor do enum passa. Um parâmetro de URL é entrada não confiável, e
  // isto evita mandar texto arbitrário para o filtro.
  // «por-rever» é a fila de decisão: calculados e já enviados para revisão.
  // É o mesmo critério que o painel conta em «Por rever», para o número e a
  // lista nunca divergirem.
  const porRever = estado === POR_REVER;
  // Os cancelados só aparecem na sua vista; os apagados, só na reciclagem (admin).
  const admin = sessao.papel === 'admin';
  const vista: VistaDiagnosticos = estado === CANCELADOS ? CANCELADOS : estado === RECICLAGEM && admin ? RECICLAGEM : 'activos';
  const filtro = vista !== 'activos' ? vista : porRever ? POR_REVER : DIAGNOSTIC_STATES.includes(estado as never) ? estado : undefined;

  const supabase = await createSessionClient();
  let consulta = supabase
    .from('diagnostics')
    .select('id, state, score, tier, created_at, arquivado_motivo, responses(contacts(name, email))')
    .order('created_at', { ascending: false })
    .range(de, ate);

  consulta = vista === CANCELADOS ? consulta.not('arquivado_em', 'is', null) : consulta.is('arquivado_em', null);
  if (porRever) consulta = consulta.in('state', [...ESTADOS_POR_REVER]);
  else if (filtro && vista === 'activos') consulta = consulta.eq('state', filtro);

  // LIST-PIL-01: as contagens das pílulas, contadas na base (cabeça, sem linhas).
  const contar = async (f?: (q: ReturnType<typeof base>) => ReturnType<typeof base>) => {
    const { count, error } = await (f ? f(base()) : base());
    return error ? null : (count ?? 0);
  };
  const base = () => supabase.from('diagnostics').select('id', { count: 'exact', head: true }).is('arquivado_em', null);
  const [{ data }, apagados, canceladosR, todos, porReverN, ...porEstado] = await Promise.all([
    consulta,
    admin ? supabase.rpc('listar_diagnosticos_apagados') : Promise.resolve({ data: null, error: null }),
    supabase.from('diagnostics').select('id', { count: 'exact', head: true }).not('arquivado_em', 'is', null),
    contar(),
    contar((q) => q.in('state', [...ESTADOS_POR_REVER])),
    ...DIAGNOSTIC_STATES.map((e) => contar((q) => q.eq('state', e))),
  ]);
  const contagens = {
    todos,
    porRever: porReverN,
    estados: Object.fromEntries(DIAGNOSTIC_STATES.map((e, i) => [e, porEstado[i] ?? null])) as Record<string, number | null>,
  };
  const reciclados = (apagados.data ?? []) as unknown as (Omit<Linha, 'state' | 'responses'> & { name: string; email: string })[];
  const { linhas, haMais } =
    vista === RECICLAGEM
      ? { linhas: reciclados.map((r): Linha => ({ ...r, state: '', responses: { contacts: { name: r.name, email: r.email } } })), haMais: false }
      : fatiar(data as unknown as Linha[] | null);
  const accoes = accoesDaVista(vista, sessao.papel);
  const feito = lerFeito(ok);

  return (
    <>
      <MemoriaLista chave="diagnosticos" />
      <AdminHeading
        titulo="Diagnósticos"
        descricao="Cada submissão produz um diagnóstico. Nenhum segue sem decisão humana."
      />

      <Feedback erro={erro} ok={feito && ok ? ok : undefined} textos={feito && ok ? { [ok]: feito } : {}} />

      <FiltrosPilula
        rotulo="Filtrar por estado"
        itens={[
          { rotulo: 'Todos', href: '/admin/diagnosticos', contagem: contagens.todos, activa: !filtro },
          {
            rotulo: 'Por rever',
            href: `/admin/diagnosticos?estado=${POR_REVER}`,
            contagem: contagens.porRever,
            activa: filtro === POR_REVER,
          },
          ...DIAGNOSTIC_STATES.filter((e) => e === filtro || (contagens.estados[e] ?? 0) > 0).map((e) => ({
            rotulo: ESTADO_DIAGNOSTICO[e].texto,
            href: `/admin/diagnosticos?estado=${e}`,
            contagem: contagens.estados[e] ?? null,
            activa: filtro === e,
          })),
          {
            rotulo: 'Cancelados',
            href: `/admin/diagnosticos?estado=${CANCELADOS}`,
            contagem: canceladosR.error ? null : canceladosR.count,
            activa: vista === CANCELADOS,
          },
          ...(admin
            ? [
                {
                  rotulo: 'Reciclagem',
                  href: `/admin/diagnosticos?estado=${RECICLAGEM}`,
                  contagem: apagados.error ? null : reciclados.length,
                  activa: vista === RECICLAGEM,
                },
              ]
            : []),
        ]}
      />

      {vista === RECICLAGEM ? (
        <p className="mb-4 max-w-[70ch] text-sm text-[color:var(--muted)]">
          O que apaga fica aqui e pode ser recuperado. Nada é eliminado sozinho: passados 30 dias, um administrador decide.
        </p>
      ) : null}
      {linhas.length > 0 ? <GerirDiagnosticos key={filtro ?? 'todos'} form="lote-diagnosticos" vista={vista} accoes={accoes} /> : null}

      <DataTable
        legenda="Diagnósticos, do mais recente para o mais antigo"
        linhas={linhas}
        chaveDe={(l) => l.id}
        vazio={
          <EmptyState
            titulo={
              vista === RECICLAGEM
                ? 'A reciclagem está vazia.'
                : vista === CANCELADOS
                  ? 'Nenhum diagnóstico cancelado.'
                  : filtro
                    ? 'Nenhum diagnóstico neste estado.'
                    : 'Ainda não há diagnósticos.'
            }
          />
        }
        colunas={[
          ...(accoes.length > 0
            ? [
                {
                  chave: 'escolher',
                  cabecalho: '',
                  render: (l: Linha) => <EscolherLinha form="lote-diagnosticos" id={l.id} rotulo={l.responses?.contacts?.name ?? 'diagnóstico'} />,
                },
              ]
            : []),
          {
            chave: 'quando',
            cabecalho: 'Criado',
            render: (l) => <DataHora valor={l.created_at} />,
          },
          {
            chave: 'quem',
            cabecalho: 'Contacto',
            render: (l) => (
              <>
                <span className="block">{l.responses?.contacts?.name ?? '—'}</span>
                <span className="block text-xs text-[color:var(--muted)]">
                  {l.responses?.contacts?.email ?? ''}
                </span>
              </>
            ),
          },
          {
            chave: 'estado',
            cabecalho: vista === RECICLAGEM ? 'Prazo' : 'Estado',
            render: (l) =>
              l.apagado_em ? (
                <>
                  <span className="block">{diasRestantes(l.apagado_em) > 0 ? `${diasRestantes(l.apagado_em)} dias` : 'Prazo terminado'}</span>
                  {l.com_oportunidade ? <span className="block text-xs text-[color:var(--muted)]">com a oportunidade</span> : null}
                </>
              ) : (
                <>
                  <StateBadge rotulo={ESTADO_DIAGNOSTICO[l.state as keyof typeof ESTADO_DIAGNOSTICO]} />
                  {l.arquivado_motivo ? (
                    <span className="mt-1 block text-xs text-[color:var(--muted)]">Motivo: {MOTIVOS_CANCELAR[l.arquivado_motivo]}</span>
                  ) : null}
                </>
              ),
          },
          {
            chave: 'classificacao',
            cabecalho: 'Classificação',
            render: (l) => <span title={CLASSIFICACAO[l.tier]}>{l.tier}</span>,
          },
          { chave: 'pontuacao', cabecalho: 'Pontuação', numerico: true, render: (l) => l.score },
          {
            chave: 'accao',
            cabecalho: '',
            render: (l) =>
              vista === RECICLAGEM ? null : (
                <Link href={`/admin/diagnosticos/${l.id}`} className="text-sm underline">
                  {vista === CANCELADOS ? 'Ver' : 'Rever'}
                </Link>
              ),
          },
        ]}
      />

      <Pagination
        base="/admin/diagnosticos"
        pagina={pagina}
        haMais={haMais}
        parametros={{ estado: filtro }}
      />
    </>
  );
}
