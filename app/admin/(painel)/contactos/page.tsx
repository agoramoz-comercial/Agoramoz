import Link from 'next/link';
import { MemoriaLista } from '@/components/admin/MemoriaLista';
import { AdminHeading, DataHora, DataTable, EmptyState, Pagination } from '@/components/admin/primitives';
import { fatiar, intervalo } from '@/lib/admin/paginacao';
import { createSessionClient } from '@/lib/auth/client';
import { podeEscrever, requireStaff } from '@/lib/auth/session';
import { idsDeContactosQueContem, procuraCifradaActiva } from '@/lib/crm/procura-cifrada';
import { CifrarContactos } from '@/components/admin/CifrarContactos';
import { GerirContactos } from '@/components/admin/contactos/GerirContactos';
import { Feedback } from '@/components/admin/Feedback';
import { EscolherLinha } from '@/components/admin/registos/GerirLote';
import { GerirCrm } from '@/components/admin/crm/GerirCrm';
import { PilulasCrm, ReciclagemCrm } from '@/components/admin/crm/VistasCrm';
import { accoesCrm, ARQUIVADOS, lerFeitoCrm, lerVista, RECICLAGEM } from '@/lib/admin/crm-gestao';
import { lerGestaoCrm } from '@/lib/crm/gestao-leitura';
import { termoContactos } from '@/lib/crm/pesquisa-modelo';

export const metadata = { title: 'Contactos' };

interface Linha {
  id: string;
  name: string;
  email: string;
  created_at: string;
  organisations: { id: string; name: string } | null;
}

export default async function ContactosPage({ searchParams }: { searchParams: Promise<{ pagina?: string; q?: string; vista?: string; ok?: string; erro?: string }> }) {
  const { pagina: paginaBruta, q, vista: vistaBruta, ok, erro } = await searchParams;
  const { pagina, de, ate } = intervalo(paginaBruta);
  const procura = termoContactos(q);

  const sessao = await requireStaff();
  const vista = lerVista(vistaBruta, sessao.papel);
  const accoes = accoesCrm(vista, sessao.papel);
  const feito = lerFeitoCrm('contacts', ok);
  const supabase = await createSessionClient();
  let consulta = supabase
    .from('contacts')
    .select('id, name, email, created_at, organisations(id, name)')
    .order('created_at', { ascending: false })
    .range(de, ate);
  consulta = vista === ARQUIVADOS ? consulta.not('arquivado_em', 'is', null) : consulta.is('arquivado_em', null);

  const idsCifrados = procura ? await idsDeContactosQueContem(supabase, procura) : null;
  if (idsCifrados) {
    // Contactos cifrados (0027): a procura foi feita na aplicação, depois de decifrar.
    consulta = consulta.in('id', idsCifrados.length ? idsCifrados : ['00000000-0000-0000-0000-000000000000']);
  } else if (procura) {
    // `termoContactos` já retirou o que mudaria a consulta do PostgREST (`,`, parênteses) e os curingas.
    consulta = consulta.or(`name.ilike.%${procura}%,email.ilike.%${procura}%`);
  }

  const [{ data }, gestao] = await Promise.all([consulta, lerGestaoCrm(supabase, 'contacts', sessao.papel)]);
  const { linhas, haMais } = fatiar(data as unknown as Linha[] | null);

  return (
    <>
      <MemoriaLista chave="contactos" />
      <AdminHeading titulo="Contactos" descricao="Quem respondeu ao diagnóstico, aos inquéritos, ou foi criado e importado pela equipa." />
      <Feedback erro={erro} ok={feito && ok ? ok : undefined} textos={feito && ok ? { [ok]: feito } : {}} />
      {podeEscrever(sessao.papel) ? <GerirContactos /> : null}
      {sessao.papel === 'admin' && procuraCifradaActiva() ? <CifrarContactos /> : null}

      <PilulasCrm tipo="contacts" vista={vista} papel={sessao.papel} contagens={{ ...gestao, apagados: gestao.apagados?.length ?? null }} />

      {vista === RECICLAGEM ? (
        <ReciclagemCrm tipo="contacts" itens={gestao.apagados} papel={sessao.papel} />
      ) : (
        <>
          <form method="get" className="mb-6 flex flex-wrap items-end gap-3">
            {vista === ARQUIVADOS ? <input type="hidden" name="vista" value={ARQUIVADOS} /> : null}
            <label className="flex flex-col gap-1">
              <span className="font-[family-name:var(--font-chakra)] text-[length:var(--text-micro)] tracking-[var(--tracking-eyebrow)] text-[color:var(--muted)] uppercase">
                Procurar
              </span>
              <input
                type="search"
                name="q"
                defaultValue={procura}
                placeholder="Nome ou correio"
                className="min-h-11 w-64 rounded-[--radius-sm] border border-[color:var(--border)] bg-[color:var(--surface)] px-3"
              />
            </label>
            <button type="submit" className="min-h-11 border border-[color:var(--border)] px-4 text-sm">
              Procurar
            </button>
            {podeEscrever(sessao.papel) ? (
              // Dados pessoais: só admin e comercial, e cada exportação fica na auditoria.
              <a
                href={procura ? `/admin/contactos/exportar?q=${encodeURIComponent(procura)}` : '/admin/contactos/exportar'}
                className="ml-auto inline-flex min-h-11 items-center border border-[color:var(--border)] px-4 text-sm"
              >
                Exportar CSV{procura ? ' (esta procura)' : ''}
              </a>
            ) : null}
          </form>

          {linhas.length > 0 ? <GerirCrm key={vista} tipo="contacts" form="lote-contactos" vista={vista} accoes={accoes} /> : null}

          <DataTable
            legenda="Contactos, do mais recente para o mais antigo"
            linhas={linhas}
            chaveDe={(l) => l.id}
            vazio={<EmptyState titulo={procura ? 'Sem resultados.' : vista === ARQUIVADOS ? 'Nenhum contacto arquivado.' : 'Ainda não há contactos.'} />}
            colunas={[
              ...(accoes.length > 0
                ? [{ chave: 'escolher', cabecalho: '', render: (l: Linha) => <EscolherLinha form="lote-contactos" id={l.id} rotulo={l.name} /> }]
                : []),
              {
                chave: 'nome',
                cabecalho: 'Nome',
                render: (l) => (
                  <Link href={`/admin/contactos/${l.id}`} className="underline">
                    {l.name}
                  </Link>
                ),
              },
              { chave: 'email', cabecalho: 'Correio', render: (l) => l.email },
              {
                chave: 'org',
                cabecalho: 'Organização',
                render: (l) =>
                  l.organisations ? (
                    <Link href={`/admin/organizacoes/${l.organisations.id}`} className="underline">
                      {l.organisations.name}
                    </Link>
                  ) : (
                    <span className="text-[color:var(--muted)]">—</span>
                  ),
              },
              {
                chave: 'criado',
                cabecalho: 'Criado',
                render: (l) => <DataHora valor={l.created_at} />,
              },
            ]}
          />

          <Pagination base="/admin/contactos" pagina={pagina} haMais={haMais} parametros={{ q: procura || undefined, vista: vista === ARQUIVADOS ? vista : undefined }} />
        </>
      )}
    </>
  );
}
