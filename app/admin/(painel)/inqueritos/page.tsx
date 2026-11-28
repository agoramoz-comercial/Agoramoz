import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AdminHeading,
  DataHora,
  DataTable,
  EmptyState,
  Pagination,
  StateBadge,
} from '@/components/admin/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { ESTADO_INQUERITO } from '@/lib/admin/labels';
import { FiltrosPilula } from '@/components/admin/FiltrosPilula';
import { ESTADOS_LISTA, lerFiltro, organizar, type LinhaInquerito } from '@/lib/admin/inqueritos-lista';
import { POR_PAGINA, intervalo } from '@/lib/admin/paginacao';
import { createSessionClient } from '@/lib/auth/client';
import { podeEscrever, requireStaff } from '@/lib/auth/session';
import { serverEnv } from '@/lib/config/env';

export const metadata = { title: 'Inquéritos' };

const ROTULO_FILTRO = { todos: 'Todos', rascunho: 'Rascunho', aberto: 'Aberto', fechado: 'Fechado' } as const;

export default async function InqueritosPage({
  searchParams,
}: {
  searchParams: Promise<{ pagina?: string; estado?: string; q?: string }>;
}) {
  if (serverEnv().SURVEYS !== 'on') notFound();
  const sessao = await requireStaff();
  const { pagina: paginaBruta, estado: estadoBruto, q: qBruto } = await searchParams;
  const { pagina, de } = intervalo(paginaBruta);
  const filtro = lerFiltro(estadoBruto);
  const q = (qBruto ?? '').slice(0, 80);

  const supabase = await createSessionClient();
  // Só `kind = 'survey'`: o questionário do diagnóstico nunca aparece aqui.
  const { data, error } = await supabase
    .from('questionnaires')
    .select(
      'id, name, active, updated_at, questionnaire_versions(version, published_at, retired_at)',
    )
    .eq('kind', 'survey')
    .order('updated_at', { ascending: false })
    // O estado é derivado das versões: filtro e contagens fazem-se aqui (até 1 000).
    .limit(1000);
  const { contagem, filtradas } = organizar((data ?? []) as unknown as LinhaInquerito[], filtro, q);
  const linhas = filtradas.slice(de, de + POR_PAGINA);
  const haMais = filtradas.length > de + POR_PAGINA;
  const href = (e: string) => {
    const p = new URLSearchParams();
    if (e !== 'todos') p.set('estado', e);
    if (q) p.set('q', q);
    const t = p.toString();
    return `/admin/inqueritos${t ? `?${t}` : ''}`;
  };

  return (
    <>
      <AdminHeading
        titulo="Inquéritos"
        descricao="Questionários partilhados por link. As respostas são anónimas, a menos que a pessoa deixe contacto e aceite o consentimento."
        accao={
          podeEscrever(sessao.papel) ? (
            <Link href="/admin/inqueritos/novo" className={buttonVariants({ size: 'sm' })}>
              Novo inquérito
            </Link>
          ) : undefined
        }
      />

      <FiltrosPilula
        rotulo="Filtrar inquéritos por estado"
        itens={ESTADOS_LISTA.map((e) => ({
          rotulo: ROTULO_FILTRO[e],
          href: href(e),
          contagem: error ? null : contagem[e],
          activa: filtro === e,
        }))}
      />
      <form role="search" action="/admin/inqueritos" className="mb-6 flex max-w-md gap-2">
        {filtro !== 'todos' ? <input type="hidden" name="estado" value={filtro} /> : null}
        <label htmlFor="q-inqueritos" className="sr-only">Pesquisar pelo nome</label>
        <input
          id="q-inqueritos"
          name="q"
          type="search"
          defaultValue={q}
          maxLength={80}
          placeholder="Pesquisar pelo nome…"
          className="min-h-11 w-full rounded-full border border-[color:var(--border)] bg-[color:var(--surface-raised)] px-4 text-sm"
        />
        <button type="submit" className="min-h-11 rounded-full border border-[color:var(--border)] px-4 text-sm">Procurar</button>
      </form>

      {error ? (
        <p
          role="alert"
          className="mb-6 border border-[color:var(--color-signal-600)] px-4 py-3 text-sm text-[color:var(--color-signal-700)]"
        >
          Não foi possível ler os inquéritos agora.
        </p>
      ) : (
        <DataTable
          legenda="Inquéritos"
          linhas={linhas}
          chaveDe={(l) => l.id}
          colunas={[
            {
              chave: 'nome',
              cabecalho: 'Nome',
              render: (l) => (
                <Link href={`/admin/inqueritos/${l.id}`} className="font-medium underline">
                  {l.name}
                </Link>
              ),
            },
            {
              chave: 'estado',
              cabecalho: 'Estado',
              render: (l) => (
                <StateBadge rotulo={ESTADO_INQUERITO[l.estado]} />
              ),
            },
            {
              chave: 'versao',
              cabecalho: 'Versão em vigor',
              numerico: true,
              render: (l) =>
                l.questionnaire_versions.find((v) => v.published_at && !v.retired_at)?.version ??
                '—',
            },
            {
              chave: 'rascunho',
              cabecalho: 'Por publicar',
              render: (l) => (l.questionnaire_versions.some((v) => !v.published_at) ? 'Sim' : '—'),
            },
            {
              chave: 'actualizado',
              cabecalho: 'Actualizado',
              render: (l) => <DataHora valor={l.updated_at} />,
            },
          ]}
          vazio={
            <EmptyState
              titulo={q || filtro !== 'todos' ? 'Nenhum inquérito com este filtro.' : 'Ainda não há inquéritos.'}
              descricao={
                podeEscrever(sessao.papel)
                  ? 'Crie o primeiro: escreva as perguntas, publique e partilhe o link.'
                  : undefined
              }
            />
          }
        />
      )}

      <Pagination
        base="/admin/inqueritos"
        pagina={pagina}
        haMais={haMais}
        parametros={{ estado: filtro !== 'todos' ? filtro : undefined, q: q || undefined }}
      />
    </>
  );
}
