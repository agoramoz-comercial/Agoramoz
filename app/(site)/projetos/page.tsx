import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Projetos } from '@/components/paginas/Projetos';
import { PROJETOS } from '@/content/i18n/projetos';
import { t } from '@/lib/i18n/texto';
import { buildMetadata } from '@/lib/seo/site';

const IDIOMA = 'pt' as const;

/**
 * Hub dos projetos — DEMONSTRAÇÃO TerraBuild (D-41). Fora do índice e do
 * sitemap até existir um projeto real e autorizado: números fictícios não
 * devem aparecer em pesquisas como se fossem da AGORAMOZ.
 */
export const metadata: Metadata = buildMetadata({
  title: t(PROJETOS.metaTitulo, IDIOMA),
  description: t(PROJETOS.metaDescricao, IDIOMA),
  path: '/projetos',
  noindex: true,
});

export default function ProjetosPage() {
  return (
    <Projetos
      idioma={IDIOMA}
      trilho={
        <Breadcrumbs
          items={[
            { name: t(PROJETOS.inicio, IDIOMA), path: '/' },
            { name: t(PROJETOS.trilho, IDIOMA), path: '/projetos' },
          ]}
          className="mb-10"
        />
      }
    />
  );
}
