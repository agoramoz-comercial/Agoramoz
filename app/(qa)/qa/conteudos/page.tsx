import { notFound } from 'next/navigation';
import { CascaAdmin } from '@/components/admin/CascaAdmin';
import { GerirConteudos } from '@/components/admin/conteudos/GerirConteudos';
import { AdminHeading, DataTable } from '@/components/admin/primitives';
import { EscolherLinha } from '@/components/admin/registos/GerirLote';
import { accoesConteudo, ARQUIVADOS, CONTEUDO, TIPOS_CONTEUDO, type TipoConteudo } from '@/lib/admin/conteudos-gestao';

export const dynamic = 'force-dynamic';

const LINHAS = [1, 2, 3].map((n) => ({ id: `00000000-0000-4000-8000-00000000000${n}`, nome: `Registo de teste ${n}` }));

/** Pré-visualização da gestão de conteúdos (`?tipo=`, `?vista=`, `?papel=`), sem sessão nem base. Dados fictícios. */
export default async function QaConteudos({ searchParams }: { searchParams: Promise<{ tipo?: string; vista?: string; papel?: string }> }) {
  if (process.env.ADMIN_PREVIEW !== 'on' || process.env.VERCEL_ENV !== undefined) notFound();
  const q = await searchParams;
  const tipo: TipoConteudo = TIPOS_CONTEUDO.find((t) => t === q.tipo) ?? 'news_artigos';
  const papel = q.papel === 'comercial' ? 'comercial' : 'admin';
  const vista = q.vista === ARQUIVADOS ? ARQUIVADOS : 'activos';
  const accoes = accoesConteudo(tipo, vista, papel);
  return (
    <div data-surface="light" className="min-h-screen bg-[color:var(--surface)] text-[color:var(--on-surface)]">
      <CascaAdmin sessao={{ nome: 'Pré-visualização', email: 'qa@exemplo.test', papel }}>
        <AdminHeading titulo={CONTEUDO[tipo].varios} descricao="Pré-visualização de QA — sem sessão nem base." />
        <GerirConteudos tipo={tipo} form="lote-qa" vista={vista} accoes={accoes} />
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
        <h2 className="mt-10 mb-3 text-sm font-medium">Na ficha</h2>
        <GerirConteudos tipo={tipo} form="gerir-qa" vista={vista} accoes={accoes} ids={[LINHAS[0]!.id]} />
      </CascaAdmin>
    </div>
  );
}
