import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { PaginaLoja, metadataLoja } from '@/components/loja/paginas';

export const metadata = metadataLoja('en');

export default function LojaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <PaginaLoja
      idioma="en"
      searchParams={searchParams}
      trilho={
        <Breadcrumbs
          idioma="en"
          items={[
            { name: 'Home', path: '/en' },
            { name: 'Full Diagnosis', path: '/en/loja' },
          ]}
          className="mb-8"
        />
      }
    />
  );
}
