import { BotaoEnviar } from '@/components/admin/BotaoEnviar';
import { Feedback } from '@/components/admin/Feedback';
import { AdminHeading, DataHora, StateBadge } from '@/components/admin/primitives';
import { ProximoPasso } from '@/components/admin/omega/ProximoPasso';
import { SemTabelas } from '@/components/admin/omega/partes';
import { verificarIntegracoes } from '@/lib/admin/omega-actions';
import { createSessionClient } from '@/lib/auth/client';
import { requireRole } from '@/lib/auth/session';
import { semTabela } from '@/lib/omega/dados';
import { INTEGRACOES, ROTULO_INTEGRACAO, type EstadoIntegracao } from '@/lib/omega/integracoes';
import { GUIAS_INTEGRACAO } from '@/lib/omega/proximo-passo';

export const metadata = { title: 'Integrações · OMEGA X' };
export const maxDuration = 60;

/** OMX-INT-UI — Estado verificado de cada integração e o passo-a-passo para ligar a que falta. */
export default async function IntegracoesPage({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string; g?: string }> }) {
  await requireRole(['admin']);
  const { erro, ok, g } = await searchParams;
  const sb = await createSessionClient();
  const { data, error } = await sb.from('omega_integracoes').select('id, estado, diagnostico, verificado_em');
  const porId = new Map(((data ?? []) as { id: string; estado: EstadoIntegracao; diagnostico: string; verificado_em: string }[]).map((l) => [l.id, l]));
  const guia = INTEGRACOES.find((i) => i.id === g);

  return (
    <>
      <AdminHeading
        titulo="Integrações"
        descricao="«Disponível» só depois de uma resposta verdadeira do fornecedor. As chaves ficam na Vercel; aqui guarda-se apenas o estado e o diagnóstico."
        accao={
          semTabela(error?.code) ? null : (
            <form action={verificarIntegracoes}>
              <BotaoEnviar aEnviar="A contactar os fornecedores…">Verificar agora</BotaoEnviar>
            </form>
          )
        }
      />
      <Feedback erro={erro} ok={ok} textos={{ verificadas: 'Integrações verificadas agora.' }} />
      {semTabela(error?.code) ? <SemTabelas /> : null}
      <ul className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {INTEGRACOES.map((i) => {
          const l = porId.get(i.id);
          return (
            <li key={i.id} className="rounded-[22px] border border-[color:var(--border)] p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-medium">{i.nome}</h2>
                {l ? <StateBadge rotulo={ROTULO_INTEGRACAO[l.estado]} /> : <span className="text-xs text-[color:var(--muted)]">por verificar</span>}
              </div>
              <p className="mt-2 text-sm text-[color:var(--muted)]">{l?.diagnostico ?? 'Ainda não verificada.'}</p>
              {l ? (
                <p className="mt-2 text-xs text-[color:var(--muted)]">
                  Verificada <DataHora valor={l.verificado_em} />
                </p>
              ) : null}
              {l?.estado !== 'AVAILABLE' ? (
                <a href={`/admin/omega/integracoes?g=${i.id}#proximo-passo`} className="mt-3 inline-block text-sm underline">
                  Como ligar, passo a passo
                </a>
              ) : null}
            </li>
          );
        })}
      </ul>
      {guia ? (
        <div className="mt-10">
          <ProximoPasso passo={{ ...GUIAS_INTEGRACAO[guia.id], origem: `integração ${guia.id}` }} />
        </div>
      ) : null}
    </>
  );
}
