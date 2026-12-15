import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { PaginaObrigado } from '@/components/loja/paginas';
import { buildMetadata } from '@/lib/seo/site';

export const metadata = buildMetadata({ title: 'Obrigado', description: 'Compra confirmada.', path: '/en/loja/obrigado', noindex: true });

export default function ObrigadoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <PaginaObrigado
      idioma="en"
      searchParams={searchParams}
      trilho={
        <Breadcrumbs
          idioma="en"
          items={[
            { name: 'Home', path: '/en' },
            { name: 'Full Diagnosis', path: '/en/loja' },
            { name: 'Thank you', path: '/en/loja/obrigado' },
          ]}
          className="mb-6"
        />
      }
    />
  );
}
