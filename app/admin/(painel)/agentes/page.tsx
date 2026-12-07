import { CentralAgentes } from '@/components/admin/agentes/CentralAgentes';
import { WorkspaceAgentes } from '@/components/admin/orquestra/WorkspaceAgentes';
import { carregarAccoes } from '@/lib/admin/aeos-servidor';
import { podeDecidir } from '@/lib/admin/agentes';
import { decidirAccao, perguntarNaArea } from '@/lib/admin/agentes-actions';
import { agentesResumo } from '@/lib/admin/agentes-areas';
import { motorDisponivel } from '@/lib/admin/agentes-motor';
import { MESA_URL } from '@/lib/admin/agentes-studio';
import { planearOrquestracao, prepararAutomacao } from '@/lib/admin/orquestra-actions';
import { requireStaff } from '@/lib/auth/session';
import { serverEnv } from '@/lib/config/env';
import { diaDeMaputo } from '@/lib/crm/modelo';
import { AUTOMACOES, ROTULO_CLASSE, precisaAprovacaoNoFluxo } from '@/lib/orquestra/catalogo';
import { n8nLigado } from '@/lib/orquestra/n8n';

export const metadata = { title: 'Workspace dos agentes' };
export const maxDuration = 300;

async function hoje(): Promise<string> {
  return diaDeMaputo(new Date(Date.now()));
}

/** AG-CENTRAL-01 + ORQ-WS-01 — Workspace dos agentes, a orquestra e a Central. */
export default async function CentralDeAgentesPage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const sessao = await requireStaff();
  const { s } = await searchParams;
  const inicial = s === 'sessao' || s === 'aprovacoes' ? s : 'pedir';
  const env = serverEnv();
  const accoes = await carregarAccoes();
  const pode = sessao.papel === 'admin' || sessao.papel === 'comercial';
  return (
    <>
      <WorkspaceAgentes
        agentes={agentesResumo()}
        accoes={accoes}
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
        motor={motorDisponivel(env)}
        n8n={n8nLigado(env)}
        hoje={await hoje()}
        podePlanear={pode && env.AGENTES_ENGINE === 'nvidia' && Boolean(env.NVIDIA_API_KEY)}
        podeLigar={podeDecidir(sessao.papel)}
        planear={planearOrquestracao}
        preparar={prepararAutomacao}
      />
      <section id="central" aria-labelledby="titulo-central" className="mt-16 border-t border-[color:var(--border)] pt-10">
        <h2 id="titulo-central" className="mb-6 text-2xl tracking-[-0.02em]">
          Central: pedir, sessão e aprovações
        </h2>
        <CentralAgentes
          agentes={agentesResumo()}
          accoes={accoes}
          mesaUrl={MESA_URL}
          motor={motorDisponivel(env)}
          podePerguntar={pode}
          podeDecidir={podeDecidir(sessao.papel)}
          perguntar={perguntarNaArea}
          decidir={decidirAccao}
          inicial={inicial}
        />
      </section>
    </>
  );
}
