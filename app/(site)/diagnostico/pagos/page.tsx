import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { PaginaLoja, metadataLoja } from '@/components/loja/paginas';
import { caminhoNoIdioma } from '@/lib/i18n/texto';
import { caminhoPagos } from '@/lib/loja/rotas';

export const metadata = metadataLoja('pt');

export default function DiagnosticosPagosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <PaginaLoja
      idioma="pt"
      searchParams={searchParams}
      trilho={
        <Breadcrumbs
          idioma="pt"
          items={[
            { name: 'Início', path: '/' },
            { name: 'Diagnóstico', path: caminhoNoIdioma('/diagnostico', 'pt') },
            { name: 'Diagnósticos pagos', path: caminhoPagos('pt') },
          ]}
          className="mb-8"
        />
      }
    />
  );
}
