import Link from 'next/link';
import { notFound } from 'next/navigation';
import { GerirConteudos } from '@/components/admin/conteudos/GerirConteudos';
import { Feedback } from '@/components/admin/Feedback';
import { FiltrosPilula } from '@/components/admin/FiltrosPilula';
import { RedaccaoNews } from '@/components/admin/news/RedaccaoNews';
import {
  AdminHeading,
  DataHora,
  DataTable,
  EmptyState,
  StateBadge,
} from '@/components/admin/primitives';
import { EscolherLinha } from '@/components/admin/registos/GerirLote';
import { buttonVariants } from '@/components/ui/Button';
import { accoesConteudo, ARQUIVADOS, lerFeitoConteudo } from '@/lib/admin/conteudos-gestao';
import { ESTADO_ARTIGO } from '@/lib/admin/labels';
import { criarArtigoDeAnalise } from '@/lib/admin/news-actions';
import { createSessionClient } from '@/lib/auth/client';
import { podeEscrever, requireStaff } from '@/lib/auth/session';
import { serverEnv } from '@/lib/config/env';
import { NOME_DA_SECCAO, type SeccaoJornal } from '@/lib/news/artigo';

export const metadata = { title: 'News — redacção' };

/** O motor responde em até 60 s; a página tem de durar mais do que isso. */
export const maxDuration = 70;

interface Linha {
  id: string;
  slug: string;
  idioma: 'pt' | 'en';
  titulo: string;
  estado: 'rascunho' | 'publicado' | 'arquivado';
  seccao: SeccaoJornal;
  gostos: number;
  partilhas: number;
  publicado_em: string | null;
  updated_at: string;
}

const ALERTA =
  'mb-6 border border-[color:var(--color-signal-600)] px-4 py-3 text-sm text-[color:var(--color-signal-700)]';

export default async function NewsAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string; ok?: string; estado?: string }>;
}) {
  const env = serverEnv();
  if (env.NEWS_BLOG !== 'on') notFound();
  const sessao = await requireStaff();
  const escreve = podeEscrever(sessao.papel);
  const { erro, ok, estado: estadoBruto } = await searchParams;

  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from('news_artigos')
    .select('id, slug, idioma, titulo, estado, seccao, gostos, partilhas, publicado_em, updated_at')
    .order('updated_at', { ascending: false })
    .limit(100);
  const linhas = (data ?? []) as Linha[];
  const publicados = linhas.filter((l) => l.estado === 'publicado');
  // LIST-PIL-01: filtro por estado sobre os 100 mais recentes já lidos (sem nova consulta).
  const ESTADOS = ['rascunho', 'publicado', 'arquivado'] as const;
  const estado = (ESTADOS as readonly string[]).includes(estadoBruto ?? '') ? (estadoBruto as Linha['estado']) : null;
  const activos = linhas.filter((l) => l.estado !== 'arquivado');
  const vistas = estado ? linhas.filter((l) => l.estado === estado) : activos;
  const vista = estado === 'arquivado' ? ARQUIVADOS : 'activos';
  // O que está no jornal nunca se elimina: na vista dos publicados só se arquiva.
  const accoes = accoesConteudo('news_artigos', vista, sessao.papel).filter((x) => estado !== 'publicado' || x === 'arquivar');
  const feito = lerFeitoConteudo('news_artigos', ok);
  const resumo: [string, number][] = [
    ['Publicados', publicados.length],
    ['Gostos nos publicados', publicados.reduce((s, l) => s + l.gostos, 0)],
    ['Partilhas nos publicados', publicados.reduce((s, l) => s + l.partilhas, 0)],
  ];

  return (
    <>
      <AdminHeading
        titulo="News — redacção"
        descricao="Escolha o país, cole a notícia, analise, reveja, junte a fotografia e publique depois de rever. Gostos e partilhas são contados no servidor."
        accao={
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/news/publicidade"
              className={buttonVariants({ size: 'sm', variant: 'outline' })}
            >
              Publicidade
            </Link>
            <Link href="/news" className={buttonVariants({ size: 'sm', variant: 'outline' })}>
              Ver o jornal
            </Link>
          </div>
        }
      />

      <Feedback erro={erro} ok={feito && ok ? ok : undefined} textos={feito && ok ? { [ok]: feito } : {}} />

      <dl className="mb-10 grid gap-px border border-[color:var(--border)] bg-[color:var(--border)] sm:grid-cols-3">
        {resumo.map(([rotulo, valor]) => (
          <div key={rotulo} className="bg-[color:var(--surface)] p-5">
            <dt className="text-sm text-[color:var(--muted)]">{rotulo}</dt>
            <dd className="mt-1 font-techno text-[length:var(--text-h3)] font-semibold tabular-nums">
              {error ? '—' : valor.toLocaleString('pt-PT')}
            </dd>
          </div>
        ))}
      </dl>

      {escreve && env.NEWS_ENGINE !== 'off' ? (
        <section id="nova-noticia" aria-label="Analisar uma notícia" className="mb-12 scroll-mt-24">
          <RedaccaoNews criar={criarArtigoDeAnalise} profundaLigada={env.NEWS_ANALISE_PROFUNDA === 'kimi' && !!env.KIMI_API_KEY} />
        </section>
      ) : escreve ? (
        <p className="mb-10 border border-[color:var(--border)] px-4 py-3 text-sm">
          O motor de análise está desligado (<code>NEWS_ENGINE=off</code>): ligue-o na Vercel para
          analisar notícias aqui.
        </p>
      ) : null}

      <h2 className="mb-4 text-[length:var(--text-h3)] tracking-[-0.02em]">Artigos</h2>
      {error ? (
        <p role="alert" className={ALERTA}>
          Não foi possível ler os artigos agora. Confirme que a migração 0015 está aplicada (linha 26
          do verificar-estado).
        </p>
      ) : (
        <>
        <FiltrosPilula
          rotulo="Filtrar artigos por estado"
          itens={[
            { rotulo: 'Activos', href: '/admin/news', contagem: activos.length, activa: !estado },
            ...ESTADOS.map((e) => ({
              rotulo: ESTADO_ARTIGO[e].texto,
              href: `/admin/news?estado=${e}`,
              contagem: linhas.filter((l) => l.estado === e).length,
              activa: estado === e,
            })),
          ]}
        />
        {vistas.length > 0 ? <GerirConteudos key={estado ?? 'activos'} tipo="news_artigos" form="lote-artigos" vista={vista} accoes={accoes} /> : null}
        <DataTable
          legenda="Artigos do jornal"
          linhas={vistas}
          chaveDe={(l) => l.id}
          colunas={[
            ...(accoes.length > 0
              ? [{ chave: 'escolher', cabecalho: '', render: (l: Linha) => <EscolherLinha form="lote-artigos" id={l.id} rotulo={l.titulo} /> }]
              : []),
            {
              chave: 'titulo',
              cabecalho: 'Título',
              render: (l) => (
                <Link href={`/admin/news/${l.id}`} className="font-medium underline">
                  {l.titulo}
                </Link>
              ),
            },
            {
              chave: 'estado',
              cabecalho: 'Estado',
              render: (l) => <StateBadge rotulo={ESTADO_ARTIGO[l.estado]} />,
            },
            { chave: 'seccao', cabecalho: 'Secção', render: (l) => NOME_DA_SECCAO[l.seccao].pt },
            { chave: 'idioma', cabecalho: 'Edição', render: (l) => l.idioma.toUpperCase() },
            {
              chave: 'gostos',
              cabecalho: 'Gostos',
              numerico: true,
              render: (l) => l.gostos.toLocaleString('pt-PT'),
            },
            {
              chave: 'partilhas',
              cabecalho: 'Partilhas',
              numerico: true,
              render: (l) => l.partilhas.toLocaleString('pt-PT'),
            },
            {
              chave: 'actualizado',
              cabecalho: 'Actualizado',
              render: (l) => <DataHora valor={l.updated_at} />,
            },
          ]}
          vazio={
            <EmptyState
              titulo={linhas.length > 0 ? 'Nenhum artigo nesta vista.' : 'Ainda não há artigos.'}
              descricao={
                escreve && linhas.length === 0
                  ? 'Analise uma notícia acima e carregue em «Criar rascunho de artigo».'
                  : undefined
              }
            />
          }
        />
        </>
      )}
    </>
  );
}
