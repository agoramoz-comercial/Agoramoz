import { notFound } from 'next/navigation';
import { CascaAdmin } from '@/components/admin/CascaAdmin';
import { GerirContactos } from '@/components/admin/contactos/GerirContactos';
import { GerirCrm } from '@/components/admin/crm/GerirCrm';
import { GestaoFicha, PilulasCrm, ReciclagemCrm } from '@/components/admin/crm/VistasCrm';
import { AdminHeading, DataTable } from '@/components/admin/primitives';
import { EscolherLinha } from '@/components/admin/registos/GerirLote';
import { accoesCrm, ARQUIVADOS, lerVista, RECICLAGEM, TIPO, TIPOS_CRM, type TipoCrm } from '@/lib/admin/crm-gestao';

export const dynamic = 'force-dynamic';

const LINHAS = [1, 2, 3, 4].map((n) => ({ id: `00000000-0000-4000-8000-00000000000${n}`, nome: `Registo de teste ${n}` }));

/** Pré-visualização da gestão do CRM (`?tipo=`, `?vista=`, `?papel=`), sem sessão nem base. Dados fictícios. */
export default async function QaContactos({ searchParams }: { searchParams: Promise<{ tipo?: string; vista?: string; papel?: string }> }) {
  if (process.env.ADMIN_PREVIEW !== 'on' || process.env.VERCEL_ENV !== undefined) notFound();
  const q = await searchParams;
  const tipo: TipoCrm = TIPOS_CRM.find((t) => t === q.tipo) ?? 'contacts';
  const papel = q.papel === 'comercial' ? 'comercial' : 'admin';
  const vista = lerVista(q.vista, papel);
  return (
    <div data-surface="light" className="min-h-screen bg-[color:var(--surface)] text-[color:var(--on-surface)]">
      <CascaAdmin sessao={{ nome: 'Pré-visualização', email: 'qa@exemplo.test', papel }}>
        <AdminHeading titulo={TIPO[tipo].varios} descricao="Pré-visualização de QA — sem sessão nem base." />
        {tipo === 'contacts' ? <GerirContactos /> : null}
        <PilulasCrm tipo={tipo} vista={vista} papel={papel} contagens={{ activos: 4, arquivados: 1, apagados: 2 }} />
        {vista === RECICLAGEM ? (
          <ReciclagemCrm
            tipo={tipo}
            papel={papel}
            itens={LINHAS.slice(0, 2).map((l, i) => ({
              ...l,
              detalhe: tipo === 'deals' ? 'novo' : 'teste@exemplo.test',
              apagado_em: i === 0 ? '2126-01-01T10:00:00Z' : '2026-01-01T10:00:00Z',
              ligados: i === 0 && tipo === 'contacts' ? 3 : 0,
            }))}
          />
        ) : (
          <>
            <GerirCrm tipo={tipo} form="lote-qa" vista={vista} accoes={accoesCrm(vista, papel)} />
            <DataTable
              legenda="Registos de teste"
              linhas={LINHAS}
              chaveDe={(l) => l.id}
              vazio={null}
              colunas={[
                { chave: 'escolher', cabecalho: '', render: (l) => <EscolherLinha form="lote-qa" id={l.id} rotulo={l.nome} /> },
                { chave: 'nome', cabecalho: 'Nome', render: (l) => l.nome },
              ]}
            />
          </>
        )}
        <h2 className="mt-10 mb-3 text-sm font-medium">Na ficha</h2>
        <GestaoFicha tipo={tipo} id={LINHAS[0]!.id} arquivadoEm={vista === ARQUIVADOS ? new Date().toISOString() : null} papel={papel} />
      </CascaAdmin>
    </div>
  );
}
