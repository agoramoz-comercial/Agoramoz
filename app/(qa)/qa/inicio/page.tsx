import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CascaAdmin } from '@/components/admin/CascaAdmin';
import { MesaComercial } from '@/components/admin/inicio/MesaComercial';
import { PassosOnboarding } from '@/components/admin/inicio/PassosOnboarding';
import { calcularMesa } from '@/lib/crm/mesa';
import { followUpsDevidos, priorizar } from '@/lib/crm/prioridade';
import { Prioridades } from '@/components/admin/inicio/Prioridades';
import type { OportunidadePipeline } from '@/lib/crm/pipeline';

/** Pré-visualização do início da colaboradora comercial, com dados de EXEMPLO. */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Pré-visualização: início', robots: { index: false, follow: false, nocache: true } };

const AGORA = new Date('2026-12-07T09:30:00+02:00');
const d = (dias: number) => new Date(AGORA.getTime() + dias * 86_400_000).toISOString();
const op = (
  id: string,
  nome: string,
  stage: string,
  valor: number | null,
  ultima: number,
  prox: number | null,
  accao: string | null,
): OportunidadePipeline => ({
  id,
  stage,
  tier: null,
  score: null,
  owner_id: 'u',
  next_action_at: prox === null ? null : d(prox),
  proxima_accao: accao,
  fase_desde: null,
  valor,
  moeda: valor === null ? null : 'MZN',
  created_at: d(-60),
  canal: 'directo',
  campanha: null,
  contacto: null,
  organizacao: { id: id, nome },
  ultima_actividade: d(ultima),
});

export default function QaInicio() {
  if (process.env.ADMIN_PREVIEW !== 'on' || process.env.VERCEL_ENV !== undefined) notFound();
  const ops = [
    op('1', 'EXEMPLO Logística', 'negociacao', 850_000, -2, 0.2, 'Ligar ao director financeiro'),
    op('2', 'EXEMPLO Agro', 'proposta', 420_000, -20, 1, 'Enviar proposta revista'),
    op('3', 'EXEMPLO Saúde', 'qualificacao', 300_000, -3, 2, 'Reunião de diagnóstico'),
    op('4', 'EXEMPLO Banco', 'novo', null, -1, null, null),
    op('5', 'EXEMPLO Energia', 'ganho', 600_000, -10, null, null),
    op('6', 'EXEMPLO Retalho', 'perdido', 200_000, -30, null, null),
  ];
  const props = [
    { id: 'p1', projeto: 'Diagnóstico 360', cliente: 'EXEMPLO Agro', estado: 'enviada', moeda: 'MZN', total: 420_000, actualizada: d(-5) },
    { id: 'p2', projeto: 'Plano 180 dias', cliente: 'EXEMPLO Energia', estado: 'aceite', moeda: 'MZN', total: 600_000, actualizada: d(-12) },
    { id: 'p3', projeto: 'Automação', cliente: 'EXEMPLO Saúde', estado: 'rascunho', moeda: 'MZN', total: 0, actualizada: d(-1) },
  ];
  const mesa = calcularMesa(ops, props, AGORA);
  return (
    <div data-surface="light" className="min-h-screen bg-[color:var(--surface)] text-[color:var(--on-surface)]">
      <CascaAdmin sessao={{ nome: 'Colaboradora EXEMPLO', email: 'qa@exemplo.test', papel: 'comercial' }}>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
          <MesaComercial
            mesa={mesa}
            reunioes={[{ id: 'r', inicio: d(0.2), tipo: 'Diagnóstico', oportunidade: { id: '3', nome: 'EXEMPLO Saúde' } }]}
            ambito="As suas oportunidades"
          />
          <PassosOnboarding
            chave="qa-onboarding"
            passos={[
              { id: 'a', titulo: 'Conhecer o pipeline', texto: 'As suas oportunidades por fase.', href: '/admin/oportunidades', accao: 'Pipeline' },
              { id: 'b', titulo: 'Criar uma proposta com IA', texto: 'A IA escreve o resto.', href: '/admin/propostas/ia', accao: 'Criar' },
              { id: 'c', titulo: 'Ver as reuniões da semana', texto: 'A agenda.', href: '/admin/agenda', accao: 'Agenda' },
            ]}
          />
        </div>
        <div className="mt-6">
          <Prioridades ranking={priorizar(ops, props, AGORA)} followUps={followUpsDevidos(ops, AGORA)} />
        </div>
      </CascaAdmin>
    </div>
  );
}
