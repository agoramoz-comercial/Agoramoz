import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AdminHeading, DataHora, DefinitionList, EmptyState } from '@/components/admin/primitives';
import { VoltarLista } from '@/components/admin/MemoriaLista';
import { Trilho } from '@/components/admin/Trilho';
import { LinhaTemporal, OportunidadesLigadas, Resumo360 } from '@/components/admin/crm/Ficha360';
import { createSessionClient } from '@/lib/auth/client';
import { podeEscrever, requireStaff } from '@/lib/auth/session';
import { crmOperacional } from '@/lib/crm/activacao';
import { linhaTemporal } from '@/lib/crm/ficha360';
import { lerEquipa } from '@/lib/crm/leitura';
import { lerFontes, lerOportunidadesDe } from '@/lib/crm/leitura360';
import { rotuloDoSetor } from '@/lib/diagnostic/mercado';
import { dominioValido } from '@/lib/crm/enriquecer';
import { EnriquecerOrganizacao } from '@/components/admin/crm/EnriquecerOrganizacao';
import { GestaoFicha } from '@/components/admin/crm/VistasCrm';
import { AdicionarPessoa, EditarOrganizacao } from '@/components/admin/organizacoes/EditarOrganizacao';
import { ROTULO_PAPEL, type Papel } from '@/lib/crm/organizacoes-importar';

export const metadata = { title: 'Organização' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function agora(): Promise<Date> {
  return new Date(Date.now());
}

/**
 * A organização a 360°: as pessoas, as oportunidades (com o valor em aberto
 * por moeda) e uma linha temporal que junta o que aconteceu com todas elas,
 * com o nome de quem em cada entrada.
 */
export default async function OrganizacaoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const sessao = await requireStaff();
  const escrever = podeEscrever(sessao.papel);
  const sb = await createSessionClient();
  const instante = await agora();
  const activo = (await crmOperacional(sb)) === true;

  const [org, contactos, oportunidades, equipa] = await Promise.all([
    sb.from('organisations').select('*').eq('id', id).maybeSingle(),
    sb.from('contacts').select('*').eq('organisation_id', id).order('created_at', { ascending: false }).limit(100),
    lerOportunidadesDe(sb, 'organisation_id', id, activo),
    lerEquipa(sb),
  ]);

  if (!org.data) notFound();
  const o = org.data as unknown as {
    id: string;
    name: string;
    domain: string | null;
    normalized_domain: string | null;
    country_code: string | null;
    sector: string | null;
    size_band: string | null;
    created_at: string;
    arquivado_em?: string | null;
    website?: string | null;
    telefone?: string | null;
    email_geral?: string | null;
    colaboradores?: number | null;
    endereco?: string | null;
    cidade?: string | null;
    redes?: Record<string, string> | null;
    fonte?: string | null;
    fonte_data?: string | null;
    notas?: string | null;
  };
  const redes = o.redes ?? {};
  const pessoas = (contactos.data ?? []) as {
    id: string;
    name: string;
    email: string | null;
    role: string | null;
    papel?: string | null;
    phone?: string | null;
    linkedin?: string | null;
    created_at: string;
  }[];
  const nomes = new Map((equipa ?? []).map((e) => [e.id, e.nome]));
  const fontes = await lerFontes(
    sb,
    oportunidades,
    pessoas.map((p) => ({ id: p.id, nome: p.name })),
  );
  const eventos = linhaTemporal({ ...fontes, consentimentos: [] }, nomes);

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <Trilho itens={[{ texto: 'Organizações', href: '/admin/organizacoes' }, { texto: o.name }]} />
        <VoltarLista chave="organizacoes" lista="/admin/organizacoes" texto="Voltar à lista" />
      </div>
      <AdminHeading titulo={o.name} descricao={o.domain ?? undefined} />

      <GestaoFicha tipo="organisations" id={o.id} arquivadoEm={o.arquivado_em} papel={sessao.papel} />

      <Resumo360 oportunidades={oportunidades} ultima={fontes.actividades[0]?.occurred_at ?? null} activo={activo} />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <aside aria-label="Propriedades" className="flex flex-col gap-4 lg:col-start-2 lg:row-start-1">
          <section aria-labelledby="dados" className="border border-[color:var(--border)] p-4">
            <h2 id="dados" className="mb-3 text-sm font-medium">
              Dados
            </h2>
            <DefinitionList
              itens={[
                {
                  termo: 'Website',
                  valor: o.website ? (
                    <a href={o.website} target="_blank" rel="noopener noreferrer" className="underline">
                      {o.website.replace(/^https?:\/\//, '')}
                    </a>
                  ) : (
                    (o.normalized_domain ?? '—')
                  ),
                },
                { termo: 'Telefone', valor: o.telefone ?? '—' },
                { termo: 'E-mail', valor: o.email_geral ?? '—' },
                { termo: 'Colaboradores', valor: o.colaboradores ?? '—' },
                { termo: 'Morada', valor: [o.endereco, o.cidade].filter(Boolean).join(', ') || '—' },
                {
                  termo: 'Redes',
                  valor: Object.keys(redes).length
                    ? Object.entries(redes).map(([k, u]) => (
                        <a key={k} href={u} target="_blank" rel="noopener noreferrer" className="mr-2 underline">
                          {k}
                        </a>
                      ))
                    : '—',
                },
                { termo: 'Fonte', valor: o.fonte ? `${o.fonte}${o.fonte_data ? ` (${o.fonte_data})` : ''}` : '—' },
                { termo: 'Setor', valor: o.sector ? rotuloDoSetor(o.country_code, o.sector) : '—' },
                { termo: 'País', valor: (o.country_code ?? '—').toUpperCase() },
                { termo: 'Dimensão', valor: o.size_band ?? '—' },
                { termo: 'Criada', valor: <DataHora valor={o.created_at} /> },
              ]}
            />
            {o.notas ? <p className="mt-3 whitespace-pre-line text-xs text-[color:var(--muted)]">{o.notas}</p> : null}
          </section>
          {o.normalized_domain && dominioValido(o.normalized_domain) ? <EnriquecerOrganizacao dominio={o.normalized_domain} /> : null}
          <section aria-labelledby="pessoas" className="border border-[color:var(--border)] p-4">
            <h2 id="pessoas" className="mb-3 text-sm font-medium">
              Pessoas <span className="tabular-nums text-[color:var(--muted)]">{pessoas.length}</span>
            </h2>
            {pessoas.length === 0 ? (
              <EmptyState titulo="Sem contactos." />
            ) : (
              <ul role="list" className="flex flex-col gap-2 text-sm">
                {pessoas.map((p) => (
                  <li key={p.id}>
                    <Link href={`/admin/contactos/${p.id}`} className="underline-offset-4 hover:underline">
                      {p.name}
                    </Link>
                    <span className="block truncate text-xs text-[color:var(--muted)]">
                      {[p.papel ? ROTULO_PAPEL[p.papel as Papel] : null, p.role, p.email, p.phone].filter(Boolean).join(' · ')}
                    </span>
                    {p.linkedin ? (
                      <a href={p.linkedin} target="_blank" rel="noopener noreferrer" className="text-xs underline">
                        LinkedIn
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            {escrever ? <AdicionarPessoa organizacao={o.id} /> : null}
          </section>
          {escrever ? (
            <EditarOrganizacao
              id={o.id}
              valores={{
                nome: o.name,
                website: o.website,
                telefone: o.telefone,
                email: o.email_geral,
                colaboradores: o.colaboradores,
                setor: o.sector,
                endereco: o.endereco,
                cidade: o.cidade,
                pais: o.country_code,
                linkedin: redes.linkedin,
                facebook: redes.facebook,
                instagram: redes.instagram,
                fonte: o.fonte,
                fonte_data: o.fonte_data,
                notas: o.notas,
              }}
            />
          ) : null}
        </aside>

        <div className="flex min-w-0 flex-col gap-8 lg:col-start-1 lg:row-start-1">
          <OportunidadesLigadas itens={oportunidades} nomes={nomes} agora={instante} activo={activo} mostrarContacto />
          <LinhaTemporal eventos={eventos} />
        </div>
      </div>
    </>
  );
}
