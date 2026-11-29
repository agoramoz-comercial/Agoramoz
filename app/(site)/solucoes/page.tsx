import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { IndiceSolucoes } from '@/components/paginas/IndiceSolucoes';
import { INDICE_SOLUCOES } from '@/content/i18n/paginas';
import { t } from '@/lib/i18n/texto';
import { buildMetadata } from '@/lib/seo/site';

const IDIOMA = 'pt' as const;

/** Cabeçalho editável no painel (/admin/site): renova a cada 10 min ou ao publicar. */
export const revalidate = 600;

export const metadata: Metadata = buildMetadata({
  title: t(INDICE_SOLUCOES.metaTitulo, IDIOMA),
  description: t(INDICE_SOLUCOES.metaDescricao, IDIOMA),
  path: '/solucoes',
});

export default function SolucoesPage() {
  return (
    <IndiceSolucoes
      idioma={IDIOMA}
      trilho={
        <Breadcrumbs
          items={[
            { name: t(INDICE_SOLUCOES.inicio, IDIOMA), path: '/' },
            { name: t(INDICE_SOLUCOES.trilho, IDIOMA), path: '/solucoes' },
          ]}
          className="mb-10"
        />
      }
    />
  );
}
