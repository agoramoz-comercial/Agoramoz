import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { PaginaLoja, metadataLoja } from '@/components/loja/paginas';
import { caminhoNoIdioma } from '@/lib/i18n/texto';
import { caminhoPagos } from '@/lib/loja/rotas';

export const metadata = metadataLoja('en');

export default function DiagnosticosPagosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <PaginaLoja
      idioma="en"
      searchParams={searchParams}
      trilho={
        <Breadcrumbs
          idioma="en"
          items={[
            { name: 'Home', path: '/en' },
            { name: 'Diagnosis', path: caminhoNoIdioma('/diagnostico', 'en') },
            { name: 'Paid diagnoses', path: caminhoPagos('en') },
          ]}
          className="mb-8"
        />
      }
    />
  );
}
