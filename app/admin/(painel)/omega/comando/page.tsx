import { BotaoEnviar } from '@/components/admin/BotaoEnviar';
import { Feedback } from '@/components/admin/Feedback';
import { AdminHeading } from '@/components/admin/primitives';
import { campo } from '@/components/admin/omega/partes';
import { planearObjectivo } from '@/lib/admin/omega-actions';
import { requireRole } from '@/lib/auth/session';
import { serverEnv } from '@/lib/config/env';
import { MAX_EQUIPA } from '@/lib/omega/orquestrador';

export const metadata = { title: 'Centro de Comando IA · OMEGA X' };
export const maxDuration = 120;

/** OMX-CMD — O objectivo entra; o Master Orchestrator escolhe a equipa e cria as execuções. */
export default async function ComandoPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  await requireRole(['admin']);
  const { erro } = await searchParams;
  const env = serverEnv();
  const motor = env.AGENTES_ENGINE === 'nvidia' && Boolean(env.NVIDIA_API_KEY);
  return (
    <>
      <AdminHeading
        titulo="Centro de Comando IA"
        descricao={`Escreva um objectivo. O OMEGA Master Orchestrator escolhe a menor equipa (até ${MAX_EQUIPA} agentes executáveis), cria uma execução por agente e uma de consolidação. Nada corre nem sai para fora até carregar em «Correr» e aprovar o que for externo.`}
      />
      <Feedback erro={erro} textos={{}} />
      {!motor ? (
        <p className="mb-6 max-w-2xl rounded-xl border border-[color:var(--border)] p-4 text-sm">
          O motor de IA está desligado: a equipa será escolhida por pistas no texto e as execuções ficam à espera do motor. Veja Integrações → NVIDIA.
        </p>
      ) : null}
      <form action={planearObjectivo} className="grid max-w-3xl gap-4 rounded-[22px] border border-[color:var(--border)] p-6">
        <div>
          <label htmlFor="objectivo" className="block text-sm font-medium">
            Objectivo
          </label>
          <p className="mt-1 text-xs text-[color:var(--muted)]">
            Ex.: «Preparar o plano comercial de 90 dias para vender o Diagnóstico Express a PME de Maputo».
          </p>
          <textarea id="objectivo" name="objectivo" required minLength={10} maxLength={2000} rows={4} className={campo} />
        </div>
        <div>
          <label htmlFor="contexto" className="block text-sm font-medium">
            Contexto (opcional)
          </label>
          <p className="mt-1 text-xs text-[color:var(--muted)]">Factos que os agentes devem usar. Não cole dados pessoais nem segredos.</p>
          <textarea id="contexto" name="contexto" maxLength={6000} rows={5} className={campo} />
        </div>
        <BotaoEnviar aEnviar="O orquestrador está a escolher a equipa…">Planear com o orquestrador</BotaoEnviar>
      </form>
    </>
  );
}
