import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { PaginaObrigado } from '@/components/loja/paginas';
import { caminhoPagos } from '@/lib/loja/rotas';
import { buildMetadata } from '@/lib/seo/site';

export const metadata = buildMetadata({ title: 'Thank you', description: 'OK', path: caminhoPagos('en', 'obrigado'), noindex: true });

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
            { name: 'Paid diagnoses', path: caminhoPagos('en') },
            { name: 'Thank you', path: caminhoPagos('en', 'obrigado') },
          ]}
          className="mb-6"
        />
      }
    />
  );
}
