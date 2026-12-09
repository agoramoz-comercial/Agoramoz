import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Sobre } from '@/components/paginas/Sobre';
import { SOBRE } from '@/content/i18n/sobre';
import { ligacao } from '@/lib/i18n/rotas';
import { caminhoNoIdioma, t } from '@/lib/i18n/texto';
import { buildMetadata } from '@/lib/seo/site';

const IDIOMA = 'en' as const;

export const metadata: Metadata = buildMetadata({
  title: t(SOBRE.metaTitulo, IDIOMA),
  description: t(SOBRE.metaDescricao, IDIOMA),
  path: caminhoNoIdioma('/sobre', IDIOMA),
});

export default function SobreEnPage() {
  return (
    <Sobre
      idioma={IDIOMA}
      trilho={
        <Breadcrumbs
          idioma={IDIOMA}
          items={[
            { name: t(SOBRE.inicio, IDIOMA), path: ligacao('/', IDIOMA).href },
            { name: t(SOBRE.trilho, IDIOMA), path: caminhoNoIdioma('/sobre', IDIOMA) },
          ]}
          className="mb-10"
        />
      }
    />
  );
}
