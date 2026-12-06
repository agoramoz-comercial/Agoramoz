import Link from 'next/link';
import { AdminHeading } from '@/components/admin/primitives';
import { CriadorPropostaIA } from '@/components/admin/propostas/CriadorPropostaIA';
import { gerarPropostaComIA } from '@/lib/admin/propostas-ia-actions';
import { createSessionClient } from '@/lib/auth/client';
import { requireRole } from '@/lib/auth/session';
import { listarPropostas, oportunidadesParaLigar } from '@/lib/propostas/leitura';
import { motorPropostasLigado } from '@/lib/propostas/ia/motor';

export const metadata = { title: 'Criar proposta com IA' };

/** Ler o website e duas chamadas ao motor no pior caso: o tecto cobre-as com folga. */
export const maxDuration = 300;

async function hoje(): Promise<string> {
  return new Date(Date.now()).toISOString().slice(0, 10);
}

export default async function PropostaIAPage() {
  await requireRole(['admin', 'comercial']);
  const supabase = await createSessionClient();
  const naBase = (await listarPropostas(supabase)).estado === 'ok';
  const oportunidades = naBase ? await oportunidadesParaLigar(supabase) : [];
  return (
    <>
      <div className="print:hidden">
        <AdminHeading
          titulo="Criar proposta com IA"
          descricao="Dê o mínimo: o cliente, o website, o que ele pediu e o preço. A IA lê o site, faz o diagnóstico, a Grand Slam Offer, o plano e o ROI, e a proposta abre no editor para rever e guardar."
          accao={
            <Link href="/admin/propostas" className="text-sm underline">
              Todas as propostas
            </Link>
          }
        />
      </div>
      <CriadorPropostaIA gerar={gerarPropostaComIA} motorLigado={motorPropostasLigado()} hoje={await hoje()} oportunidades={naBase ? oportunidades : null} />
    </>
  );
}
