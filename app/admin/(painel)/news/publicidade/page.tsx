import Link from 'next/link';
import { notFound } from 'next/navigation';
import { GerirConteudos } from '@/components/admin/conteudos/GerirConteudos';
import { Feedback } from '@/components/admin/Feedback';
import { FiltrosPilula } from '@/components/admin/FiltrosPilula';
import { ANUNCIO_VAZIO, FormularioAnuncio } from '@/components/admin/news/FormularioAnuncio';
import { AdminHeading, DataTable, EmptyState, StateBadge } from '@/components/admin/primitives';
import { EscolherLinha } from '@/components/admin/registos/GerirLote';
import { accoesConteudo, ARQUIVADOS, hrefConteudo, lerFeitoConteudo } from '@/lib/admin/conteudos-gestao';
import { guardarAnuncio } from '@/lib/admin/news-actions';
import { conversoesPorCampanha } from '@/lib/admin/news-metricas';
import { createSessionClient } from '@/lib/auth/client';
import { podeEscrever, requireStaff } from '@/lib/auth/session';
import { serverEnv } from '@/lib/config/env';
import { taxa } from '@/lib/news/anuncios';

export const metadata = { title: 'Publicidade — News' };

interface Linha {
  id: string;
  slug: string;
  titulo: string;
  destino: string;
  activo: boolean;
  inicio: string | null;
  fim: string | null;
  impressoes: number;
  alcance_unico: number;
  cliques: number;
  cliques_unicos: number;
  arquivado_em: string | null;
}

const n = (v: number | null | undefined) => (v === null || v === undefined ? '—' : v.toLocaleString('pt-PT'));

function noAr(l: Linha, agora: number): boolean {
  return (
    l.activo &&
    (!l.inicio || new Date(l.inicio).getTime() <= agora) &&
    (!l.fim || new Date(l.fim).getTime() > agora)
  );
}

async function agora(): Promise<number> {
  return Date.now();
}

export default async function PublicidadePage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string; ok?: string; vista?: string }>;
}) {
  if (serverEnv().NEWS_BLOG !== 'on') notFound();
  const sessao = await requireStaff();
  const escreve = podeEscrever(sessao.papel);
  const { erro, ok, vista: v } = await searchParams;

  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from('news_anuncios')
    .select('id, slug, titulo, destino, activo, inicio, fim, impressoes, alcance_unico, cliques, cliques_unicos, arquivado_em')
    .order('created_at', { ascending: false })
    .limit(100);
  const todas = ((data ?? []) as Linha[]).map((l) => ({
    ...l,
    impressoes: Number(l.impressoes),
    alcance_unico: Number(l.alcance_unico),
    cliques: Number(l.cliques),
    cliques_unicos: Number(l.cliques_unicos),
  }));
  const vista = v === ARQUIVADOS ? ARQUIVADOS : 'activos';
  const linhas = todas.filter((l) => (l.arquivado_em !== null) === (vista === ARQUIVADOS));
  const accoes = accoesConteudo('news_anuncios', vista, sessao.papel);
  const feito = lerFeitoConteudo('news_anuncios', ok);
  const conversoes = await conversoesPorCampanha(supabase, linhas.map((l) => l.slug));
  const momento = await agora();

  return (
    <>
      <AdminHeading
        titulo="Publicidade — o outdoor do News"
        descricao="Os anúncios que correm no jornal. Cada impressão e cada clique contam no servidor; as conversões vêm da campanha do anúncio (estimativa)."
        accao={
          <Link href="/admin/news" className="text-sm underline underline-offset-4">
            Voltar à redacção
          </Link>
        }
      />

      <Feedback erro={erro} ok={feito && ok ? ok : undefined} textos={feito && ok ? { [ok]: feito } : {}} />

      {error ? (
        <p
          role="alert"
          className="mb-6 border border-[color:var(--color-signal-600)] px-4 py-3 text-sm text-[color:var(--color-signal-700)]"
        >
          Não foi possível ler os anúncios agora. Confirme que a migração 0015 está aplicada.
        </p>
      ) : (
        <>
        <FiltrosPilula
          rotulo="Filtrar anúncios por situação"
          itens={[
            { rotulo: 'Activos', href: hrefConteudo('news_anuncios', 'activos'), contagem: todas.filter((l) => !l.arquivado_em).length, activa: vista === 'activos' },
            { rotulo: 'Arquivados', href: hrefConteudo('news_anuncios', ARQUIVADOS), contagem: todas.filter((l) => l.arquivado_em).length, activa: vista === ARQUIVADOS },
          ]}
        />
        {linhas.length > 0 ? <GerirConteudos key={vista} tipo="news_anuncios" form="lote-anuncios" vista={vista} accoes={accoes} /> : null}
        <DataTable
          legenda="Anúncios e resultados"
          linhas={linhas}
          chaveDe={(l) => l.id}
          colunas={[
            ...(accoes.length > 0
              ? [{ chave: 'escolher', cabecalho: '', render: (l: Linha) => <EscolherLinha form="lote-anuncios" id={l.id} rotulo={l.titulo} /> }]
              : []),
            {
              chave: 'titulo',
              cabecalho: 'Anúncio',
              render: (l) => (
                <span className="grid gap-0.5">
                  <Link href={`/admin/news/publicidade/${l.id}`} className="font-medium underline">
                    {l.titulo}
                  </Link>
                  <span className="text-xs text-[color:var(--muted)]">
                    {l.slug} → {l.destino}
                  </span>
                </span>
              ),
            },
            {
              chave: 'estado',
              cabecalho: 'Estado',
              render: (l) => (
                <StateBadge
                  rotulo={
                    noAr(l, momento)
                      ? { texto: 'No ar', tom: 'bom' }
                      : l.activo
                        ? { texto: 'Fora de datas', tom: 'aviso' }
                        : { texto: 'Desligado', tom: 'neutro' }
                  }
                />
              ),
            },
            { chave: 'imp', cabecalho: 'Impressões', numerico: true, render: (l) => n(l.impressoes) },
            { chave: 'alc', cabecalho: 'Alcance único', numerico: true, render: (l) => n(l.alcance_unico) },
            { chave: 'cli', cabecalho: 'Cliques', numerico: true, render: (l) => n(l.cliques) },
            { chave: 'pes', cabecalho: 'Pessoas que clicaram', numerico: true, render: (l) => n(l.cliques_unicos) },
            {
              chave: 'ctr',
              cabecalho: 'CTR',
              numerico: true,
              render: (l) => {
                const t = taxa(l.cliques, l.impressoes);
                return t === null ? '—' : `${t.toLocaleString('pt-PT')} %`;
              },
            },
            {
              chave: 'conv',
              cabecalho: 'Respostas / oportunidades',
              numerico: true,
              render: (l) => {
                const c = conversoes?.get(l.slug);
                return c ? `${n(c.respostas)} / ${n(c.oportunidades)}` : '—';
              },
            },
          ]}
          vazio={
            <EmptyState
              titulo={vista === ARQUIVADOS ? 'Nenhum anúncio arquivado.' : todas.length > 0 ? 'Todos os anúncios estão arquivados.' : 'Ainda não há anúncios.'}
              descricao={escreve && todas.length === 0 ? 'Crie o primeiro abaixo; nasce desligado até o ligar.' : undefined}
            />
          }
        />
        </>
      )}

      {escreve && (
        <section aria-labelledby="anuncio-novo" className="mt-12 max-w-3xl">
          <h2 id="anuncio-novo" className="mb-4 text-[length:var(--text-h3)] tracking-[-0.02em]">
            Novo anúncio
          </h2>
          <FormularioAnuncio valores={ANUNCIO_VAZIO} accao={guardarAnuncio} textoBotao="Criar anúncio (desligado)" />
        </section>
      )}
    </>
  );
}
