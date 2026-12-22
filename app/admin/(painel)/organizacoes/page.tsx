import Link from 'next/link';
import { MemoriaLista } from '@/components/admin/MemoriaLista';
import { AdminHeading, DataHora, DataTable, EmptyState, Pagination } from '@/components/admin/primitives';
import { rotuloDoSetor } from '@/lib/diagnostic/mercado';
import { fatiar, intervalo } from '@/lib/admin/paginacao';
import { createSessionClient } from '@/lib/auth/client';
import { podeEscrever, requireStaff } from '@/lib/auth/session';
import { MapaCrm } from '@/components/admin/mapas/MapaCrm';
import { Feedback } from '@/components/admin/Feedback';
import { EscolherLinha } from '@/components/admin/registos/GerirLote';
import { GerirCrm } from '@/components/admin/crm/GerirCrm';
import { PilulasCrm, ReciclagemCrm } from '@/components/admin/crm/VistasCrm';
import { accoesCrm, ARQUIVADOS, lerFeitoCrm, lerVista, RECICLAGEM } from '@/lib/admin/crm-gestao';
import { lerGestaoCrm } from '@/lib/crm/gestao-leitura';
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

export default async function OrganizacoesPage({ searchParams }: { searchParams: Promise<{ pagina?: string; vista?: string; ok?: string; erro?: string }> }) {
  const { pagina: paginaBruta, vista: vistaBruta, ok, erro } = await searchParams;
  const { pagina, de, ate } = intervalo(paginaBruta);

  const sessao = await requireStaff();
  const vista = lerVista(vistaBruta, sessao.papel);
  const accoes = accoesCrm(vista, sessao.papel);
  const feito = lerFeitoCrm('organisations', ok);
  const supabase = await createSessionClient();
  const consulta = supabase
    .from('organisations')
    .select('id, name, domain, country_code, sector, created_at')
    .order('created_at', { ascending: false })
    .range(de, ate);
  const [{ data }, gestao] = await Promise.all([
    vista === ARQUIVADOS ? consulta.not('arquivado_em', 'is', null) : consulta.is('arquivado_em', null),
    lerGestaoCrm(supabase, 'organisations', sessao.papel),
  ]);

  const { linhas, haMais } = fatiar(data as unknown as Linha[] | null);

  return (
    <>
      <MemoriaLista chave="organizacoes" />
      <AdminHeading
        titulo="Organizações"
        descricao="Empresas-alvo e clientes, com as pessoas que decidem e influenciam a compra. Também se criam sozinhas a partir do domínio do correio de trabalho (nunca de correio pessoal)."
      />
      <Feedback erro={erro} ok={feito && ok ? ok : undefined} textos={feito && ok ? { [ok]: feito } : {}} />
      <GerirOrganizacoes podeEscrever={podeEscrever(sessao.papel)} />
      {pagina === 1 && vista === 'activos' ? <MapaCrm /> : null}

      <PilulasCrm tipo="organisations" vista={vista} papel={sessao.papel} contagens={{ ...gestao, apagados: gestao.apagados?.length ?? null }} />

      {vista === RECICLAGEM ? (
        <ReciclagemCrm tipo="organisations" itens={gestao.apagados} papel={sessao.papel} />
      ) : (
        <>
          {linhas.length > 0 ? <GerirCrm key={vista} tipo="organisations" form="lote-organizacoes" vista={vista} accoes={accoes} /> : null}

          <DataTable
            legenda="Organizações conhecidas"
            linhas={linhas}
            chaveDe={(l) => l.id}
            vazio={<EmptyState titulo={vista === ARQUIVADOS ? 'Nenhuma organização arquivada.' : 'Ainda não há organizações.'} />}
            colunas={[
              ...(accoes.length > 0
                ? [{ chave: 'escolher', cabecalho: '', render: (l: Linha) => <EscolherLinha form="lote-organizacoes" id={l.id} rotulo={l.name} /> }]
                : []),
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

          <Pagination base="/admin/organizacoes" pagina={pagina} haMais={haMais} parametros={{ vista: vista === ARQUIVADOS ? vista : undefined }} />
        </>
      )}
    </>
  );
}
