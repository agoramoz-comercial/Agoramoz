import Link from 'next/link';
import { MemoriaLista } from '@/components/admin/MemoriaLista';
import { AdminHeading, DataHora, DataTable, EmptyState, Pagination } from '@/components/admin/primitives';
import { rotuloDoSetor } from '@/lib/diagnostic/mercado';
import { fatiar, intervalo } from '@/lib/admin/paginacao';
import { createSessionClient } from '@/lib/auth/client';
import { podeEscrever, requireStaff } from '@/lib/auth/session';
import { MapaCrm } from '@/components/admin/mapas/MapaCrm';
import { GerirOrganizacoes } from '@/components/admin/organizacoes/GerirOrganizacoes';

export const metadata = { title: 'Organizações' };

interface Linha {
  id: string;
  name: string;
  domain: string | null;
  country_code: string | null;
  sector: string | null;
  created_at: string;
}

export default async function OrganizacoesPage({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const { pagina: paginaBruta } = await searchParams;
  const { pagina, de, ate } = intervalo(paginaBruta);

  const sessao = await requireStaff();
  const supabase = await createSessionClient();
  const { data } = await supabase
    .from('organisations')
    .select('id, name, domain, country_code, sector, created_at')
    .order('created_at', { ascending: false })
    .range(de, ate);

  const { linhas, haMais } = fatiar(data as unknown as Linha[] | null);

  return (
    <>
      <MemoriaLista chave="organizacoes" />
      <AdminHeading
        titulo="Organizações"
        descricao="Empresas-alvo e clientes, com as pessoas que decidem e influenciam a compra. Também se criam sozinhas a partir do domínio do correio de trabalho (nunca de correio pessoal)."
      />
      <GerirOrganizacoes podeEscrever={podeEscrever(sessao.papel)} />
      {pagina === 1 ? <MapaCrm /> : null}

      <DataTable
        legenda="Organizações conhecidas"
        linhas={linhas}
        chaveDe={(l) => l.id}
        vazio={<EmptyState titulo="Ainda não há organizações." />}
        colunas={[
          {
            chave: 'nome',
            cabecalho: 'Nome',
            render: (l) => (
              <Link href={`/admin/organizacoes/${l.id}`} className="underline">
                {l.name}
              </Link>
            ),
          },
          {
            chave: 'dominio',
            cabecalho: 'Domínio',
            render: (l) => l.domain ?? <span className="text-[color:var(--muted)]">—</span>,
          },
          {
            chave: 'setor',
            cabecalho: 'Setor',
            render: (l) => (l.sector ? rotuloDoSetor(l.country_code, l.sector) : '—'),
          },
          {
            chave: 'pais',
            cabecalho: 'País',
            render: (l) => (l.country_code ?? '—').toUpperCase(),
          },
          {
            chave: 'criada',
            cabecalho: 'Criada',
            render: (l) => <DataHora valor={l.created_at} />,
          },
        ]}
      />

      <Pagination base="/admin/organizacoes" pagina={pagina} haMais={haMais} />
    </>
  );
}
