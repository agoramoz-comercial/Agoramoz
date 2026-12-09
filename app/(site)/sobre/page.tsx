import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Sobre } from '@/components/paginas/Sobre';
import { SOBRE } from '@/content/i18n/sobre';
import { t } from '@/lib/i18n/texto';
import { buildMetadata } from '@/lib/seo/site';

const IDIOMA = 'pt' as const;

export const metadata: Metadata = buildMetadata({
  title: t(SOBRE.metaTitulo, IDIOMA),
  description: t(SOBRE.metaDescricao, IDIOMA),
  path: '/sobre',
});

export default function SobrePage() {
  return (
    <Sobre
      idioma={IDIOMA}
      trilho={
        <Breadcrumbs
          items={[
            { name: t(SOBRE.inicio, IDIOMA), path: '/' },
            { name: t(SOBRE.trilho, IDIOMA), path: '/sobre' },
          ]}
          className="mb-10"
        />
      }
    />
  );
}
