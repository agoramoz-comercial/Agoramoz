import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Casos, CASOS_TEXTO } from '@/components/paginas/Casos';
import { ligacao } from '@/lib/i18n/rotas';
import { caminhoNoIdioma } from '@/lib/i18n/texto';
import { buildMetadata } from '@/lib/seo/site';

const IDIOMA = 'en' as const;
const X = CASOS_TEXTO[IDIOMA];

/** Os logótipos mudam no admin (revalidatePath); de resto, refresca de 10 em 10 minutos. */
export const revalidate = 600;

export const metadata: Metadata = buildMetadata({ title: X.meta, description: X.metaDesc, path: caminhoNoIdioma('/casos', IDIOMA) });

export default function CasosPage() {
  return (
    <Casos
      idioma={IDIOMA}
      trilho={
        <Breadcrumbs
          idioma={IDIOMA}
          items={[
            { name: X.inicio, path: ligacao('/', IDIOMA).href },
            { name: X.trilho, path: caminhoNoIdioma('/casos', IDIOMA) },
          ]}
          className="mb-10"
        />
      }
    />
  );
}
