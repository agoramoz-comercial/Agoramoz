import Link from 'next/link';
import { AccoesReuniao } from '@/components/admin/agenda/AccoesReuniao';
import { FiltrosPilula } from '@/components/admin/FiltrosPilula';
import { AdminHeading, DataHora, EmptyState } from '@/components/admin/primitives';
import { listarMarcacoes, MENSAGEM_CAL, type EstadoCal, type MarcacaoCal } from '@/lib/agendamento/cal-api';
import { createSessionClient } from '@/lib/auth/client';
import { podeEscrever, requireStaff } from '@/lib/auth/session';
import { serverEnv } from '@/lib/config/env';

export const metadata = { title: 'Agenda' };

const ESTADOS: readonly { chave: EstadoCal; rotulo: string }[] = [
  { chave: 'upcoming', rotulo: 'Próximas' },
  { chave: 'unconfirmed', rotulo: 'Por confirmar' },
  { chave: 'past', rotulo: 'Passadas' },
  { chave: 'cancelled', rotulo: 'Canceladas' },
];

interface Reuniao {
  cal_uid: string;
  deal_id: string | null;
  estado: string;
  tipo: string | null;
  inicio: string | null;
}

/**
 * Agenda (Cal.com). A fonte de verdade é o webhook (tabela `reunioes`): diz a
 * que oportunidade pertence cada marcação. Com CAL_API_KEY, a lista vem da API
 * do Cal.com (com quem marcou e o link da chamada) e cada marcação pode ser
 * cancelada ou reagendada daqui; sem chave, mostram-se as reuniões do webhook.
 */
export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  const sessao = await requireStaff();
  const { estado: bruto } = await searchParams;
  const estado = ESTADOS.find((e) => e.chave === bruto)?.chave ?? 'upcoming';
  const chave = serverEnv().CAL_API_KEY;
  const escreve = podeEscrever(sessao.papel);

  const sb = await createSessionClient();
  const { data: reunioes } = await sb
    .from('reunioes')
    .select('cal_uid, deal_id, estado, tipo, inicio')
    .order('inicio', { ascending: estado !== 'past' && estado !== 'cancelled' })
    .limit(200);
  const porUid = new Map(((reunioes ?? []) as Reuniao[]).map((r) => [r.cal_uid, r]));

  const cal = chave ? await listarMarcacoes({ chave }, estado) : null;
  const agora = Date.now();
  const doWebhook = ((reunioes ?? []) as Reuniao[]).filter((r) => {
    const t = r.inicio ? Date.parse(r.inicio) : 0;
    if (estado === 'cancelled') return r.estado === 'cancelada';
    if (estado === 'past') return r.estado !== 'cancelada' && t < agora;
    if (estado === 'unconfirmed') return false;
    return r.estado !== 'cancelada' && t >= agora;
  });

  const linhas: { uid: string; titulo: string; inicio: string | null; fim?: string; pessoas: string; link?: string | null; deal: string | null }[] =
    cal?.ok
      ? cal.marcacoes.map((m: MarcacaoCal) => ({
          uid: m.uid,
          titulo: m.title || 'Marcação',
          inicio: m.start,
          fim: m.end,
          pessoas: m.attendees.map((a) => a.name || a.email).filter(Boolean).join(', '),
          link: m.meetingUrl,
          deal: porUid.get(m.uid)?.deal_id ?? null,
        }))
      : doWebhook.map((r) => ({ uid: r.cal_uid, titulo: r.tipo || 'Reunião', inicio: r.inicio, pessoas: '—', deal: r.deal_id }));

  return (
    <>
      <AdminHeading
        titulo="Agenda"
        descricao="As marcações feitas no Cal.com, ligadas à oportunidade. Cancelar ou reagendar avisa a pessoa pelo Cal.com."
      />
      <FiltrosPilula
        rotulo="Filtrar marcações"
        itens={ESTADOS.map((e) => ({ rotulo: e.rotulo, href: `/admin/agenda?estado=${e.chave}`, contagem: null, activa: e.chave === estado }))}
      />
      {!chave && <p className="mb-4 text-sm text-[color:var(--muted)]">{MENSAGEM_CAL.sem_chave}</p>}
      {cal && !cal.ok && <p role="alert" className="mb-4 text-sm text-[#9b1c1c]">{MENSAGEM_CAL[cal.erro]}</p>}
      {linhas.length === 0 ? (
        <EmptyState titulo="Sem marcações neste estado." descricao="Quando alguém marcar em /marcar, aparece aqui." />
      ) : (
        <ul className="grid gap-3">
          {linhas.map((l) => (
            <li key={l.uid} className="admin-cartao flex flex-wrap items-center justify-between gap-4 border border-[color:var(--border)] p-5">
              <div className="min-w-0">
                <p className="font-medium">{l.titulo}</p>
                <p className="text-sm text-[color:var(--muted)]">
                  {l.inicio ? <DataHora valor={l.inicio} /> : 'Sem data'} · {l.pessoas}
                </p>
                <p className="mt-1 flex flex-wrap gap-3 text-sm">
                  {l.deal ? (
                    <Link href={`/admin/oportunidades/${l.deal}`} className="underline underline-offset-4">
                      Abrir a oportunidade
                    </Link>
                  ) : (
                    <span className="text-[color:var(--muted)]">Sem oportunidade ligada</span>
                  )}
                  {l.link && (
                    <a href={l.link} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                      Entrar na chamada
                    </a>
                  )}
                </p>
              </div>
              {chave && cal?.ok && escreve && (estado === 'upcoming' || estado === 'unconfirmed') && (
                <AccoesReuniao uid={l.uid} titulo={l.titulo} />
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
