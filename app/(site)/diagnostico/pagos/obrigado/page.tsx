import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { PaginaObrigado } from '@/components/loja/paginas';
import { caminhoPagos } from '@/lib/loja/rotas';
import { buildMetadata } from '@/lib/seo/site';

export const metadata = buildMetadata({ title: 'Obrigado', description: 'OK', path: caminhoPagos('pt', 'obrigado'), noindex: true });

export default function ObrigadoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <PaginaObrigado
      idioma="pt"
      searchParams={searchParams}
      trilho={
        <Breadcrumbs
          idioma="pt"
          items={[
            { name: 'Início', path: '/' },
            { name: 'Diagnósticos pagos', path: caminhoPagos('pt') },
            { name: 'Obrigado', path: caminhoPagos('pt', 'obrigado') },
          ]}
          className="mb-6"
        />
      }
    />
  );
}
