import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { PaginaLoja, metadataLoja } from '@/components/loja/paginas';

export const metadata = metadataLoja('pt');

export default function LojaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <PaginaLoja
      idioma="pt"
      searchParams={searchParams}
      trilho={
        <Breadcrumbs
          idioma="pt"
          items={[
            { name: 'Início', path: '/' },
            { name: 'Diagnóstico Completo', path: '/loja' },
          ]}
          className="mb-8"
        />
      }
    />
  );
}
