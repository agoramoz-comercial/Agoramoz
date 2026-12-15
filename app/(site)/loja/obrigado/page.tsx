import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { PaginaObrigado } from '@/components/loja/paginas';
import { buildMetadata } from '@/lib/seo/site';

export const metadata = buildMetadata({ title: 'Obrigado', description: 'Compra confirmada.', path: '/loja/obrigado', noindex: true });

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
            { name: 'Diagnóstico Completo', path: '/loja' },
            { name: 'Obrigado', path: '/loja/obrigado' },
          ]}
          className="mb-6"
        />
      }
    />
  );
}
