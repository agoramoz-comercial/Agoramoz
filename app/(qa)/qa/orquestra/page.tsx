import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CascaAdmin } from '@/components/admin/CascaAdmin';
import { LinhaHoje } from '@/components/admin/orquestra/LinhaHoje';
import { WorkspaceAgentes } from '@/components/admin/orquestra/WorkspaceAgentes';
import type { AccaoAgente } from '@/lib/admin/agentes';
import { agentesResumo } from '@/lib/admin/agentes-areas';
import { linhaDaSemana } from '@/lib/admin/linha-hoje';
import { AUTOMACOES, ROTULO_CLASSE, precisaAprovacaoNoFluxo } from '@/lib/orquestra/catalogo';
import { planearQa, prepararQa } from './acoes';

/** Pré-visualização do dashboard (linha do tempo) e do Workspace dos agentes, com dados de EXEMPLO. */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Pré-visualização: orquestra', robots: { index: false, follow: false, nocache: true } };

const AGORA = new Date('2026-12-07T09:30:00+02:00');
const h = (d: number, hh: number) => new Date(AGORA.getTime() + d * 86_400_000 + (hh - 9.5) * 3_600_000).toISOString();
const op = (id: string, nome: string, quando: string, accao: string) => ({
  id,
  next_action_at: quando,
  proxima_accao: accao,
  organizacao: { nome },
  contacto: null,
});

const ACCOES: AccaoAgente[] = [
  {
    id: '1',
    agente: 'AG-15',
    tipo: 'comunicacao_externa',
    titulo: 'Seguimento da proposta EXEMPLO Lda',
    descricao: '',
    estado: 'precisa_aprovacao',
    alvo: 'orquestra:AG-01',
    criadaEm: h(0, 8.2),
  },
  {
    id: '2',
    agente: 'AG-06',
    tipo: 'tarefa_interna',
    titulo: 'Triagem: 4 leads novos',
    descricao: '',
    estado: 'registada',
    alvo: 'central',
    criadaEm: h(0, 9),
  },
  {
    id: '3',
    agente: 'AG-05',
    tipo: 'tarefa_interna',
    titulo: 'Mapa de prospects de logística',
    descricao: '',
    estado: 'registada',
    alvo: 'orquestra:AG-01',
    criadaEm: h(0, 9.4),
  },
  {
    id: '4',
    agente: 'AG-04',
    tipo: 'publicacao',
    titulo: 'Publicar 2 notícias do radar',
    descricao: '',
    estado: 'aprovada',
    alvo: 'news',
    criadaEm: h(-1, 15),
  },
  {
    id: '5',
    agente: 'CF18',
    tipo: 'tarefa_interna',
    titulo: 'Site: todas as páginas a responder',
    descricao: '',
    estado: 'registada',
    alvo: 'central',
    criadaEm: h(-1, 6),
  },
];

export default function QaOrquestra() {
  if (process.env.ADMIN_PREVIEW !== 'on' || process.env.VERCEL_ENV !== undefined) notFound();
  const dias = linhaDaSemana(
    AGORA,
    [
      { id: 'r1', inicio: h(0, 14), tipo: 'Diagnóstico', oportunidade: { id: 'o1', nome: 'EXEMPLO Logística' } },
      { id: 'r2', inicio: h(2, 10), tipo: 'Proposta', oportunidade: { id: 'o2', nome: 'EXEMPLO Transportes' } },
    ],
    [
      op('o3', 'EXEMPLO Agro', h(0, 11), 'Ligar ao director'),
      op('o4', 'EXEMPLO Saúde', h(1, 9), 'Enviar proposta'),
      op('o5', 'EXEMPLO Banco', h(3, 16), 'Rever contrato'),
    ],
    [op('o6', 'EXEMPLO Energia', h(-2, 9), 'Responder ao e-mail')],
  );
  return (
    <div data-surface="light" className="min-h-screen bg-[color:var(--surface)] text-[color:var(--on-surface)]">
      <CascaAdmin sessao={{ nome: 'Pré-visualização', email: 'qa@exemplo.test', papel: 'admin' }}>
        <LinhaHoje
          nome="Gestor EXEMPLO"
          papel="admin"
          data="segunda-feira, 7 de dezembro"
          sinais={[
            { rotulo: 'Atrasadas', valor: 1, alerta: true },
            { rotulo: 'Para hoje', valor: 1 },
            { rotulo: 'Sem dono', valor: 3 },
            { rotulo: 'Reuniões', valor: 2, unidade: '7 dias' },
          ]}
          dias={dias}
          funil={[
            { rotulo: 'Diagnósticos iniciados', valor: 42 },
            { rotulo: 'Submetidos', valor: 18 },
            { rotulo: 'Oportunidades criadas', valor: 9 },
            { rotulo: 'Reuniões marcadas', valor: 5 },
            { rotulo: 'Ganhos', valor: 2 },
          ]}
        />
        <WorkspaceAgentes
          agentes={agentesResumo()}
          accoes={ACCOES}
          automacoes={AUTOMACOES.map((a) => ({
            id: a.id,
            nome: a.nome,
            descricao: a.descricao,
            classe: a.classe,
            rotuloClasse: ROTULO_CLASSE[a.classe],
            agente: a.agente,
            responsaveis: a.responsaveis,
            quando: a.gatilho.tipo === 'agenda' ? a.gatilho.quando : 'Por evento (webhook)',
            aprovacao: precisaAprovacaoNoFluxo(a.classe),
          }))}
          motor="nvidia"
          n8n={false}
          hoje="2026-12-07"
          podePlanear
          podeLigar
          planear={planearQa}
          preparar={prepararQa}
        />
      </CascaAdmin>
    </div>
  );
}
