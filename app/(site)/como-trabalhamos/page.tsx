import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { ComoTrabalhamos } from '@/components/paginas/ComoTrabalhamos';
import { COMO_TRABALHAMOS } from '@/content/i18n/como-trabalhamos';
import { t } from '@/lib/i18n/texto';
import { buildMetadata } from '@/lib/seo/site';

const IDIOMA = 'pt' as const;

export const metadata: Metadata = buildMetadata({
  title: t(COMO_TRABALHAMOS.metaTitulo, IDIOMA),
  description: t(COMO_TRABALHAMOS.metaDescricao, IDIOMA),
  path: '/como-trabalhamos',
});

export default function ComoTrabalhamosPage() {
  return (
    <ComoTrabalhamos
      idioma={IDIOMA}
      trilho={
        <Breadcrumbs
          items={[
            { name: t(COMO_TRABALHAMOS.inicio, IDIOMA), path: '/' },
            { name: t(COMO_TRABALHAMOS.trilho, IDIOMA), path: '/como-trabalhamos' },
          ]}
          className="mb-10"
        />
      }
    />
  );
}
