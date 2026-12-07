import { diaDeMaputo } from '@/lib/crm/modelo';

/**
 * HOJE-LINHA-01 — A semana como linha do tempo: um dia por coluna, com as
 * reuniões e as próximas acções desse dia (dia civil de Maputo). O que está
 * atrasado entra na coluna de hoje.
 */

export interface EventoLinha {
  readonly tipo: 'reuniao' | 'accao' | 'atrasada';
  readonly titulo: string;
  readonly quando: string;
  readonly href: string;
}

export interface DiaLinha {
  readonly dia: string;
  readonly rotulo: string;
  readonly semana: string;
  readonly hoje: boolean;
  readonly eventos: readonly EventoLinha[];
}

const DIA_MS = 86_400_000;

export function linhaDaSemana(
  agora: Date,
  reunioes: readonly {
    id: string;
    inicio: string;
    tipo: string | null;
    oportunidade: { id: string; nome: string } | null;
  }[],
  accoes: readonly {
    id: string;
    next_action_at: string | null;
    proxima_accao: string | null;
    organizacao: { nome: string } | null;
    contacto: { nome: string } | null;
  }[],
  atrasadas: readonly {
    id: string;
    next_action_at: string | null;
    proxima_accao: string | null;
    organizacao: { nome: string } | null;
    contacto: { nome: string } | null;
  }[],
  dias = 7,
): DiaLinha[] {
  const hoje = diaDeMaputo(agora);
  const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('pt-PT', { timeZone: 'Africa/Maputo', ...o });
  const nome = (o: { organizacao: { nome: string } | null; contacto: { nome: string } | null }) => o.organizacao?.nome ?? o.contacto?.nome ?? 'Oportunidade';
  const colunas: DiaLinha[] = [];
  for (let i = 0; i < dias; i += 1) {
    const d = new Date(agora.getTime() + i * DIA_MS);
    const chave = diaDeMaputo(d);
    const eventos: EventoLinha[] = [];
    if (i === 0)
      for (const a of atrasadas)
        eventos.push({
          tipo: 'atrasada',
          titulo: a.proxima_accao || nome(a),
          quando: a.next_action_at ?? '',
          href: `/admin/oportunidades/${a.id}`,
        });
    for (const r of reunioes)
      if (diaDeMaputo(new Date(r.inicio)) === chave)
        eventos.push({
          tipo: 'reuniao',
          titulo: r.oportunidade?.nome ?? r.tipo ?? 'Reunião',
          quando: r.inicio,
          href: r.oportunidade ? `/admin/oportunidades/${r.oportunidade.id}` : '/admin/agenda',
        });
    for (const a of accoes)
      if (a.next_action_at && diaDeMaputo(new Date(a.next_action_at)) === chave)
        eventos.push({
          tipo: 'accao',
          titulo: a.proxima_accao || nome(a),
          quando: a.next_action_at,
          href: `/admin/oportunidades/${a.id}`,
        });
    colunas.push({
      dia: chave,
      rotulo: chave === hoje ? 'Hoje' : fmt(d, { weekday: 'short', day: 'numeric' }).replace('.', ''),
      semana: fmt(d, { day: '2-digit', month: 'short' }).replace('.', ''),
      hoje: chave === hoje,
      eventos,
    });
  }
  return colunas;
}
