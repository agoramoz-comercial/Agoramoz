import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Contactos } from '@/components/paginas/Contactos';
import { CONTACTOS } from '@/content/i18n/contactos';
import { t } from '@/lib/i18n/texto';
import { buildMetadata } from '@/lib/seo/site';

const IDIOMA = 'pt' as const;

export const metadata: Metadata = buildMetadata({
  title: t(CONTACTOS.metaTitulo, IDIOMA),
  description: t(CONTACTOS.metaDescricao, IDIOMA),
  path: '/contactos',
});

export default function ContactosPage() {
  return (
    <Contactos
      idioma={IDIOMA}
      trilho={
        <Breadcrumbs
          items={[
            { name: t(CONTACTOS.inicio, IDIOMA), path: '/' },
            { name: t(CONTACTOS.trilho, IDIOMA), path: '/contactos' },
          ]}
          className="mb-10"
        />
      }
    />
  );
}
