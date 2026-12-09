import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Faq } from '@/components/paginas/Faq';
import { FAQ } from '@/content/i18n/faq';
import { ligacao } from '@/lib/i18n/rotas';
import { caminhoNoIdioma, t } from '@/lib/i18n/texto';
import { buildMetadata } from '@/lib/seo/site';

const IDIOMA = 'en' as const;

export const metadata: Metadata = buildMetadata({
  title: t(FAQ.metaTitulo, IDIOMA),
  description: t(FAQ.metaDescricao, IDIOMA),
  path: caminhoNoIdioma('/faq', IDIOMA),
});

export default function FaqEnPage() {
  return (
    <Faq
      idioma={IDIOMA}
      trilho={
        <Breadcrumbs
          idioma={IDIOMA}
          items={[
            { name: t(FAQ.inicio, IDIOMA), path: ligacao('/', IDIOMA).href },
            { name: t(FAQ.trilho, IDIOMA), path: caminhoNoIdioma('/faq', IDIOMA) },
          ]}
          className="mb-10"
        />
      }
    />
  );
}
