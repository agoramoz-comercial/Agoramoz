import { CentralAgentes } from '@/components/admin/agentes/CentralAgentes';
import { AdminHeading } from '@/components/admin/primitives';
import { carregarAccoes } from '@/lib/admin/aeos-servidor';
import { podeDecidir } from '@/lib/admin/agentes';
import { decidirAccao, perguntarNaArea } from '@/lib/admin/agentes-actions';
import { agentesResumo } from '@/lib/admin/agentes-areas';
import { motorDisponivel } from '@/lib/admin/agentes-motor';
import { MESA_URL } from '@/lib/admin/agentes-studio';
import { requireStaff } from '@/lib/auth/session';
import { serverEnv } from '@/lib/config/env';

export const metadata = { title: 'Central de agentes' };

/** AG-CENTRAL-01 — Central de agentes: sessão da Mesa, pedidos e aprovações. */
export default async function CentralDeAgentesPage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const sessao = await requireStaff();
  const { s } = await searchParams;
  const inicial = s === 'sessao' || s === 'aprovacoes' ? s : 'pedir';
  return (
    <>
      <AdminHeading
        titulo="Central de agentes"
        descricao="56 agentes ZABATAINA, CODEFORGE e WIE-X. Peça trabalho, veja o histórico e decida o que precisa de aprovação."
      />
      <CentralAgentes
        agentes={agentesResumo()}
        accoes={await carregarAccoes()}
        mesaUrl={MESA_URL}
        motor={motorDisponivel(serverEnv())}
        podePerguntar={sessao.papel === 'admin' || sessao.papel === 'comercial'}
        podeDecidir={podeDecidir(sessao.papel)}
        perguntar={perguntarNaArea}
        decidir={decidirAccao}
        inicial={inicial}
      />
    </>
  );
}
