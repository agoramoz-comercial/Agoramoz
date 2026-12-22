import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AdminHeading, DataHora, DefinitionList } from '@/components/admin/primitives';
import { VoltarLista } from '@/components/admin/MemoriaLista';
import { Trilho } from '@/components/admin/Trilho';
import { Consentimento, LinhaTemporal, OportunidadesLigadas, Resumo360 } from '@/components/admin/crm/Ficha360';
import { createSessionClient } from '@/lib/auth/client';
import { podeEscrever, requireStaff } from '@/lib/auth/session';
import { EditarContacto } from '@/components/admin/contactos/EditarContacto';
import { ROTULO_PAPEL, type Papel } from '@/lib/crm/organizacoes-importar';
import { crmOperacional } from '@/lib/crm/activacao';
import { estadoConsentimento, linhaTemporal, type RegistoConsentimento } from '@/lib/crm/ficha360';
import { lerEquipa } from '@/lib/crm/leitura';
import { GestaoFicha } from '@/components/admin/crm/VistasCrm';
import { lerFontes, lerOportunidadesDe } from '@/lib/crm/leitura360';

export const metadata = { title: 'Contacto' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function agora(): Promise<Date> {
  return new Date(Date.now());
}

/**
 * O contacto a 360°: quem é, a que empresa pertence, o estado do seu
 * consentimento, as oportunidades (com dono e próximo passo) e uma só linha
 * temporal com tudo — respostas, actividades, reuniões, consentimentos.
 */
export default async function ContactoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const sessao = await requireStaff();
  const sb = await createSessionClient();
  const instante = await agora();
  const activo = (await crmOperacional(sb)) === true;

  const [contacto, consentimentos, oportunidades, equipa, orgs] = await Promise.all([
    sb.from('contacts').select('*, organisations(id, name, domain)').eq('id', id).maybeSingle(),
    sb
      .from('consent_records')
      .select('id, purpose, granted, consent_text, consent_version, captured_at, withdrawn_at')
      .eq('contact_id', id)
      .order('captured_at', { ascending: false }),
    lerOportunidadesDe(sb, 'contact_id', id, activo),
    lerEquipa(sb),
    sb.from('organisations').select('id, name').order('name').limit(2000),
  ]);

  if (!contacto.data) notFound();
  const c = contacto.data as unknown as {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    papel?: string | null;
    linkedin?: string | null;
    fonte?: string | null;
    fonte_data?: string | null;
    role: string | null;
    source: string | null;
    created_at: string;
    arquivado_em?: string | null;
    organisations: { id: string; name: string; domain: string | null } | null;
  };
  const registos = (consentimentos.data ?? []) as RegistoConsentimento[];
  const nomes = new Map((equipa ?? []).map((e) => [e.id, e.nome]));
  const fontes = await lerFontes(sb, oportunidades, [{ id: c.id, nome: c.name }]);
  const eventos = linhaTemporal({ ...fontes, consentimentos: registos }, nomes);
  const ultima = fontes.actividades[0]?.occurred_at ?? null;

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <Trilho itens={[{ texto: 'Contactos', href: '/admin/contactos' }, { texto: c.name }]} />
        <VoltarLista chave="contactos" lista="/admin/contactos" texto="Voltar à lista" />
      </div>
      <AdminHeading titulo={c.name} descricao={[c.role, c.organisations?.name].filter(Boolean).join(' · ') || c.email || undefined} />

      <GestaoFicha tipo="contacts" id={c.id} arquivadoEm={c.arquivado_em} papel={sessao.papel} />

      <Resumo360 oportunidades={oportunidades} ultima={ultima} activo={activo} />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <aside aria-label="Propriedades" className="flex flex-col gap-4 lg:col-start-2 lg:row-start-1">
          <section aria-labelledby="dados" className="border border-[color:var(--border)] p-4">
            <h2 id="dados" className="mb-3 text-sm font-medium">
              Dados
            </h2>
            <DefinitionList
              itens={[
                { termo: 'Email', valor: c.email ?? '—' },
                { termo: 'Papel na compra', valor: c.papel ? ROTULO_PAPEL[c.papel as Papel] : '—' },
                {
                  termo: 'LinkedIn',
                  valor: c.linkedin ? (
                    <a href={c.linkedin} target="_blank" rel="noopener noreferrer" className="underline">
                      Perfil
                    </a>
                  ) : (
                    '—'
                  ),
                },
                { termo: 'Fonte', valor: c.fonte ? `${c.fonte}${c.fonte_data ? ` (${c.fonte_data})` : ''}` : '—' },
                { termo: 'Telefone', valor: c.phone ?? '—' },
                { termo: 'Cargo', valor: c.role ?? '—' },
                {
                  termo: 'Organização',
                  valor: c.organisations ? (
                    <Link href={`/admin/organizacoes/${c.organisations.id}`} className="underline">
                      {c.organisations.name}
                    </Link>
                  ) : (
                    'Sem organização'
                  ),
                },
                { termo: 'Origem', valor: c.source ?? '—' },
                { termo: 'Criado', valor: <DataHora valor={c.created_at} /> },
              ]}
            />
          </section>
          {podeEscrever(sessao.papel) ? (
            <EditarContacto
              id={c.id}
              organizacoes={((orgs.data ?? []) as { id: string; name: string }[]).map((o) => ({ id: o.id, nome: o.name }))}
              v={{
                nome: c.name,
                email: c.email,
                telefone: c.phone,
                cargo: c.role,
                papel: c.papel ?? null,
                linkedin: c.linkedin ?? null,
                fonte: c.fonte ?? null,
                fonte_data: c.fonte_data ?? null,
                organizacao: c.organisations?.id ?? null,
              }}
            />
          ) : null}
          <Consentimento actuais={estadoConsentimento(registos)} registos={registos} />
        </aside>

        <div className="flex min-w-0 flex-col gap-8 lg:col-start-1 lg:row-start-1">
          <OportunidadesLigadas itens={oportunidades} nomes={nomes} agora={instante} activo={activo} />
          <LinhaTemporal eventos={eventos} />
        </div>
      </div>
    </>
  );
}
