import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Contactos } from '@/components/paginas/Contactos';
import { CONTACTOS } from '@/content/i18n/contactos';
import { ligacao } from '@/lib/i18n/rotas';
import { caminhoNoIdioma, t } from '@/lib/i18n/texto';
import { buildMetadata } from '@/lib/seo/site';

const IDIOMA = 'en' as const;

export const metadata: Metadata = buildMetadata({
  title: t(CONTACTOS.metaTitulo, IDIOMA),
  description: t(CONTACTOS.metaDescricao, IDIOMA),
  path: caminhoNoIdioma('/contactos', IDIOMA),
});

export default function ContactosEnPage() {
  return (
    <Contactos
      idioma={IDIOMA}
      trilho={
        <Breadcrumbs
          idioma={IDIOMA}
          items={[
            { name: t(CONTACTOS.inicio, IDIOMA), path: ligacao('/', IDIOMA).href },
            { name: t(CONTACTOS.trilho, IDIOMA), path: caminhoNoIdioma('/contactos', IDIOMA) },
          ]}
          className="mb-10"
        />
      }
    />
  );
}
