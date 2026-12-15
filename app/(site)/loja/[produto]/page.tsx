import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { PaginaDoProduto, metadataProduto, paramsProdutos } from '@/components/loja/paginas';

type Props = { params: Promise<{ produto: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export const dynamicParams = false;
export const generateStaticParams = paramsProdutos;

export function generateMetadata({ params }: Props) {
  return metadataProduto('pt', params);
}

export default function ProdutoPage({ params, searchParams }: Props) {
  return (
    <PaginaDoProduto
      idioma="pt"
      params={params}
      searchParams={searchParams}
      trilho={(nome, id) => (
        <Breadcrumbs
          idioma="pt"
          items={[
            { name: 'Início', path: '/' },
            { name: 'Diagnóstico Completo', path: '/loja' },
            { name: nome, path: `/loja/${id}` },
          ]}
          className="mb-6"
        />
      )}
    />
  );
}
