import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Faq } from '@/components/paginas/Faq';
import { FAQ } from '@/content/i18n/faq';
import { t } from '@/lib/i18n/texto';
import { buildMetadata } from '@/lib/seo/site';

const IDIOMA = 'pt' as const;

export const metadata: Metadata = buildMetadata({
  title: t(FAQ.metaTitulo, IDIOMA),
  description: t(FAQ.metaDescricao, IDIOMA),
  path: '/faq',
});

export default function FaqPage() {
  return (
    <Faq
      idioma={IDIOMA}
      trilho={
        <Breadcrumbs
          items={[
            { name: t(FAQ.inicio, IDIOMA), path: '/' },
            { name: t(FAQ.trilho, IDIOMA), path: '/faq' },
          ]}
          className="mb-10"
        />
      }
    />
  );
}
