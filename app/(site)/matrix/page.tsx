import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { PaginaMatrix } from '@/components/matrix/PaginaMatrix';
import { COPIA_MATRIX } from '@/content/matrix';
import { buildMetadata } from '@/lib/seo/site';
import { ligacao } from '@/lib/i18n/rotas';

const IDIOMA = 'pt' as const;

export const metadata: Metadata = buildMetadata({
  title: COPIA_MATRIX.metaTitulo[IDIOMA],
  description: COPIA_MATRIX.metaDescricao[IDIOMA],
  path: '/matrix',
  bilingue: true,
});

export default function Page() {
  return (
    <PaginaMatrix
      idioma={IDIOMA}
      trilho={
        <Breadcrumbs
          idioma={IDIOMA}
          className="mb-10"
          items={[
            { name: 'Início', path: ligacao('/', IDIOMA).href },
            { name: 'Made In Mindset', path: '/matrix' },
          ]}
        />
      }
    />
  );
}
