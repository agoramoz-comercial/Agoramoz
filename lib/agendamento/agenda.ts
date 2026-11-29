import type { EstadoCal } from './cal-api';

export interface Reuniao {
  cal_uid: string;
  deal_id: string | null;
  estado: string;
  tipo: string | null;
  inicio: string | null;
}

/** Reuniões do webhook no mesmo recorte dos estados do Cal.com. */
export function filtrarReunioes(reunioes: readonly Reuniao[], estado: EstadoCal, agora: number = Date.now()): Reuniao[] {
  return reunioes.filter((r) => {
    const t = r.inicio ? Date.parse(r.inicio) : 0;
    if (estado === 'cancelled') return r.estado === 'cancelada';
    if (estado === 'past') return r.estado !== 'cancelada' && t < agora;
    if (estado === 'unconfirmed') return false;
    return r.estado !== 'cancelada' && t >= agora;
  });
}
