import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { ComoTrabalhamos } from '@/components/paginas/ComoTrabalhamos';
import { COMO_TRABALHAMOS } from '@/content/i18n/como-trabalhamos';
import { ligacao } from '@/lib/i18n/rotas';
import { caminhoNoIdioma, t } from '@/lib/i18n/texto';
import { buildMetadata } from '@/lib/seo/site';

const IDIOMA = 'en' as const;

export const metadata: Metadata = buildMetadata({
  title: t(COMO_TRABALHAMOS.metaTitulo, IDIOMA),
  description: t(COMO_TRABALHAMOS.metaDescricao, IDIOMA),
  path: caminhoNoIdioma('/como-trabalhamos', IDIOMA),
});

export default function ComoTrabalhamosEnPage() {
  return (
    <ComoTrabalhamos
      idioma={IDIOMA}
      trilho={
        <Breadcrumbs
          idioma={IDIOMA}
          items={[
            { name: t(COMO_TRABALHAMOS.inicio, IDIOMA), path: ligacao('/', IDIOMA).href },
            { name: t(COMO_TRABALHAMOS.trilho, IDIOMA), path: caminhoNoIdioma('/como-trabalhamos', IDIOMA) },
          ]}
          className="mb-10"
        />
      }
    />
  );
}
