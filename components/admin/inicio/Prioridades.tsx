import Link from 'next/link';
import { Flame, Mail, MessageCircle, Phone } from 'lucide-react';
import type { FollowUp, Pontuacao } from '@/lib/crm/prioridade';
import type { OportunidadePipeline } from '@/lib/crm/pipeline';
import { CopiarRascunho } from './CopiarRascunho';

const COR = { quente: '#DDF247', morno: '#f3e2b3', frio: '#e7e6e0' } as const;
const CANAL = { email: Mail, whatsapp: MessageCircle, chamada: Phone } as const;
const nome = (o: OportunidadePipeline) => o.organizacao?.nome ?? o.contacto?.nome ?? 'Oportunidade';

/**
 * PRIO-01 — A quem ligar primeiro (pontuação com motivos) e os follow-ups
 * devidos hoje, com o rascunho pronto a rever e enviar.
 */
export function Prioridades({
  ranking,
  followUps,
}: {
  ranking: readonly { oportunidade: OportunidadePipeline; pontuacao: Pontuacao }[];
  followUps: readonly FollowUp[];
}) {
  return (
    <section aria-labelledby="prioridades" className="grid gap-6 rounded-[34px] bg-[#f4f3ee] p-4 text-[#0b0a09] sm:p-6 lg:grid-cols-2">
      <div>
        <h2 id="prioridades" className="flex items-center gap-2 text-2xl tracking-[-0.03em]">
          <Flame className="size-5" aria-hidden /> Leads por prioridade
        </h2>
        <p className="mt-1 text-xs text-[#5e5d59]">
          Pontuação de 0 a 100: diagnóstico, fase, actividade, próxima acção e proposta. Os pesos são um pressuposto.
        </p>
        {ranking.length === 0 ? (
          <p className="mt-4 text-sm text-[#5e5d59]">Sem oportunidades abertas.</p>
        ) : (
          <ol className="mt-4 flex flex-col gap-2">
            {ranking.slice(0, 6).map(({ oportunidade: o, pontuacao: p }) => (
              <li key={o.id} className="rounded-2xl bg-white p-3">
                <div className="flex items-center justify-between gap-3">
                  <Link href={`/admin/oportunidades/${o.id}`} className="min-w-0 truncate text-sm font-medium underline-offset-4 hover:underline">
                    {nome(o)}
                  </Link>
                  <span className="shrink-0 rounded-full px-2.5 py-1 text-xs tabular-nums" style={{ background: COR[p.nivel] }}>
                    {p.pontos} · {p.nivel}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#5e5d59]">{p.motivos.join(' · ')}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
      <div>
        <h2 className="text-2xl tracking-[-0.03em]">Follow-ups devidos</h2>
        <p className="mt-1 text-xs text-[#5e5d59]">Sequência por fase, contada desde a última actividade. Registar a actividade recomeça a contagem.</p>
        {followUps.length === 0 ? (
          <p className="mt-4 text-sm text-[#5e5d59]">Nada devido hoje.</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-2">
            {followUps.slice(0, 6).map((f) => {
              const Icone = CANAL[f.passo.canal];
              return (
                <li key={f.oportunidade.id} className="rounded-2xl bg-white p-3 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <Link href={`/admin/oportunidades/${f.oportunidade.id}`} className="min-w-0 truncate font-medium underline-offset-4 hover:underline">
                      {nome(f.oportunidade)}
                    </Link>
                    <span className="shrink-0 text-[11px] text-[#5e5d59] tabular-nums">
                      passo {f.indice + 1}/{f.total}
                      {f.atraso > 0 ? ` · ${f.atraso} d de atraso` : ' · hoje'}
                    </span>
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-xs">
                    <Icone className="size-3.5" aria-hidden /> {f.passo.titulo}
                  </p>
                  <p className="mt-2 rounded-xl bg-[#f4f3ee] p-2 text-xs">{f.mensagem}</p>
                  <div className="mt-2">
                    <CopiarRascunho texto={f.mensagem} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
