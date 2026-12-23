import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Diagnostico } from '@/components/paginas/Diagnostico';
import { DIAGNOSTICO } from '@/content/i18n/diagnostico';
import { t } from '@/lib/i18n/texto';
import { buildMetadata } from '@/lib/seo/site';

const IDIOMA = 'pt' as const;

export const metadata: Metadata = buildMetadata({
  title: t(DIAGNOSTICO.metaTitulo, IDIOMA),
  description: t(DIAGNOSTICO.metaDescricao, IDIOMA),
  path: '/diagnostico',
  imagemPropria: true,
});

// O preço do Diagnóstico Express muda com o painel e com o fim da oferta.
export const revalidate = 3600;

export default function DiagnosticoPage() {
  return (
    <Diagnostico
      idioma={IDIOMA}
      trilho={
        <Breadcrumbs
          items={[
            { name: t(DIAGNOSTICO.inicio, IDIOMA), path: '/' },
            { name: t(DIAGNOSTICO.trilho, IDIOMA), path: '/diagnostico' },
          ]}
          className="mb-10"
        />
      }
    />
  );
}
