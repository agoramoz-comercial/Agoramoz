import Link from 'next/link';
import { AccoesReuniao } from '@/components/admin/agenda/AccoesReuniao';
import { FiltrosPilula } from '@/components/admin/FiltrosPilula';
import { AdminHeading, DataHora, EmptyState } from '@/components/admin/primitives';
import { listarMarcacoes, MENSAGEM_CAL, type EstadoCal, type MarcacaoCal } from '@/lib/agendamento/cal-api';
import { createSessionClient } from '@/lib/auth/client';
import { podeEscrever, requireStaff } from '@/lib/auth/session';
import { serverEnv } from '@/lib/config/env';
import { filtrarReunioes, type Reuniao } from '@/lib/agendamento/agenda';
import { EditarReuniao, NovaReuniao, type Opcoes } from '@/components/admin/agenda/ReuniaoManual';
import { paraMaputo, ROTULO_ESTADO, type EstadoAgenda } from '@/lib/agendamento/manual';

interface Manual {
  id: string;
  titulo: string;
  inicio: string;
  fim: string | null;
  local: string | null;
  notas: string | null;
  estado: EstadoAgenda;
  contact_id: string | null;
  organisation_id: string | null;
  deal_id: string | null;
}

export const metadata = { title: 'Agenda' };

const ESTADOS: readonly { chave: EstadoCal; rotulo: string }[] = [
  { chave: 'upcoming', rotulo: 'Próximas' },
  { chave: 'unconfirmed', rotulo: 'Por confirmar' },
  { chave: 'past', rotulo: 'Passadas' },
  { chave: 'cancelled', rotulo: 'Canceladas' },
];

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

  // Reuniões manuais (0030): as próximas primeiro; as passadas no filtro «Passadas».
  const agora = new Date().toISOString();
  let qm = sb.from('agenda').select('id, titulo, inicio, fim, local, notas, estado, contact_id, organisation_id, deal_id').limit(200);
  qm =
    estado === 'past'
      ? qm.lt('inicio', agora).neq('estado', 'cancelada').order('inicio', { ascending: false })
      : estado === 'cancelled'
        ? qm.eq('estado', 'cancelada').order('inicio', { ascending: false })
        : estado === 'unconfirmed'
          ? qm.eq('id', '00000000-0000-0000-0000-000000000000')
          : qm.gte('inicio', agora).neq('estado', 'cancelada').order('inicio', { ascending: true });
  const [{ data: manuais, error: erroManual }, ct, og, dl] = await Promise.all([
    qm,
    sb.from('contacts').select('id, name').order('created_at', { ascending: false }).limit(1000),
    sb.from('organisations').select('id, name').order('name').limit(1000),
    sb.from('deals').select('id, contacts(name), organisations(name)').order('created_at', { ascending: false }).limit(500),
  ]);
  const opcoes: Opcoes = {
    contactos: ((ct.data ?? []) as { id: string; name: string }[]).map((c) => ({ id: c.id, nome: c.name })),
    organizacoes: ((og.data ?? []) as { id: string; name: string }[]).map((o) => ({ id: o.id, nome: o.name })),
    oportunidades: ((dl.data ?? []) as unknown as { id: string; contacts: { name: string } | null; organisations: { name: string } | null }[]).map((d) => ({
      id: d.id,
      nome: [d.organisations?.name, d.contacts?.name].filter(Boolean).join(' · ') || d.id.slice(0, 8),
    })),
  };
  const nomeDe = (lista: { id: string; nome: string }[], id: string | null) => (id ? lista.find((x) => x.id === id)?.nome : undefined);
  const listaManual = (manuais ?? []) as Manual[];

  const cal = chave ? await listarMarcacoes({ chave }, estado) : null;
  const doWebhook = filtrarReunioes((reunioes ?? []) as Reuniao[], estado);

  const linhas: { uid: string; titulo: string; inicio: string | null; fim?: string; pessoas: string; link?: string | null; deal: string | null }[] = cal?.ok
    ? cal.marcacoes.map((m: MarcacaoCal) => ({
        uid: m.uid,
        titulo: m.title || 'Marcação',
        inicio: m.start,
        fim: m.end,
        pessoas: m.attendees
          .map((a) => a.name || a.email)
          .filter(Boolean)
          .join(', '),
        link: m.meetingUrl,
        deal: porUid.get(m.uid)?.deal_id ?? null,
      }))
    : doWebhook.map((r) => ({ uid: r.cal_uid, titulo: r.tipo || 'Reunião', inicio: r.inicio, pessoas: '—', deal: r.deal_id }));

  return (
    <>
      <AdminHeading titulo="Agenda" descricao="As reuniões marcadas pela equipa e as marcações feitas no Cal.com, ligadas ao contacto e à oportunidade." />
      {escreve ? <NovaReuniao opcoes={opcoes} /> : null}
      <FiltrosPilula
        rotulo="Filtrar marcações"
        itens={ESTADOS.map((e) => ({ rotulo: e.rotulo, href: `/admin/agenda?estado=${e.chave}`, contagem: null, activa: e.chave === estado }))}
      />
      <section aria-labelledby="manuais" className="mb-8">
        <h2 id="manuais" className="mb-3 text-sm font-medium">
          Reuniões da equipa <span className="tabular-nums text-[color:var(--muted)]">{listaManual.length}</span>
        </h2>
        {erroManual ? (
          <p className="text-sm text-[color:var(--muted)]">A agenda manual fica activa depois de aplicar a migração 0030.</p>
        ) : listaManual.length === 0 ? (
          <EmptyState titulo="Sem reuniões neste estado." descricao="Use «+ Nova reunião» para marcar uma." />
        ) : (
          <ul className="grid gap-3">
            {listaManual.map((m) => (
              <li key={m.id} className="admin-cartao border border-[color:var(--border)] p-5">
                <p className="font-medium">
                  {m.titulo} <span className="text-xs text-[color:var(--muted)]">· {ROTULO_ESTADO[m.estado]}</span>
                </p>
                <p className="text-sm text-[color:var(--muted)]">
                  <DataHora valor={m.inicio} />
                  {m.local ? ` · ${m.local}` : ''}
                </p>
                <p className="mt-1 flex flex-wrap gap-3 text-sm">
                  {m.contact_id ? (
                    <Link href={`/admin/contactos/${m.contact_id}`} className="underline underline-offset-4">
                      {nomeDe(opcoes.contactos, m.contact_id) ?? 'Contacto'}
                    </Link>
                  ) : null}
                  {m.organisation_id ? (
                    <Link href={`/admin/organizacoes/${m.organisation_id}`} className="underline underline-offset-4">
                      {nomeDe(opcoes.organizacoes, m.organisation_id) ?? 'Organização'}
                    </Link>
                  ) : null}
                  {m.deal_id ? (
                    <Link href={`/admin/oportunidades/${m.deal_id}`} className="underline underline-offset-4">
                      Abrir a oportunidade
                    </Link>
                  ) : null}
                </p>
                {m.notas ? <p className="mt-2 whitespace-pre-line text-sm">{m.notas}</p> : null}
                {escreve ? (
                  <EditarReuniao
                    opcoes={opcoes}
                    v={{
                      id: m.id,
                      titulo: m.titulo,
                      inicio: paraMaputo(m.inicio),
                      fim: paraMaputo(m.fim),
                      local: m.local,
                      notas: m.notas,
                      estado: m.estado,
                      contacto: m.contact_id,
                      organizacao: m.organisation_id,
                      oportunidade: m.deal_id,
                    }}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
      <h2 className="mb-3 text-sm font-medium">Marcações do Cal.com</h2>
      {!chave && <p className="mb-4 text-sm text-[color:var(--muted)]">{MENSAGEM_CAL.sem_chave}</p>}
      {cal && !cal.ok && (
        <p role="alert" className="mb-4 text-sm text-[#9b1c1c]">
          {MENSAGEM_CAL[cal.erro]}
        </p>
      )}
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
              {chave && cal?.ok && escreve && (estado === 'upcoming' || estado === 'unconfirmed') && <AccoesReuniao uid={l.uid} titulo={l.titulo} />}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
