import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { PaginaDoProduto, metadataProduto, paramsProdutos } from '@/components/loja/paginas';
import { caminhoPagos } from '@/lib/loja/rotas';

type Props = { params: Promise<{ produto: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

// Os produtos criados em /admin/loja não estão no build: a página procura-os e dá 404 se não existirem.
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
            { name: 'Diagnósticos pagos', path: caminhoPagos('pt') },
            { name: nome, path: caminhoPagos('pt', id) },
          ]}
          className="mb-6"
        />
      )}
    />
  );
}
