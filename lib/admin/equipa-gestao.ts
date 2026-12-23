/**
 * EQUIPA-01 — Convidar, remover e repor acessos (0050). Regras puras,
 * partilhadas pelo ecrã, pelas acções e pelos testes. A base volta a verificar tudo.
 */
export const ACCOES_PERFIL = ['remover', 'repor', 'cancelar'] as const;
export type AccaoPerfil = (typeof ACCOES_PERFIL)[number];

export const VALIDADE_CONVITE_DIAS = 7;

export interface Perfil {
  readonly id: string;
  readonly display_name: string;
  readonly role: string;
  readonly active: boolean;
  readonly created_at: string;
  readonly convite_em: string | null;
  readonly removido_em: string | null;
}
export interface ContaEquipa {
  readonly id: string;
  readonly email: string;
  readonly convite_expira_em: string | null;
  readonly oportunidades: number;
}

export type Situacao = 'activo' | 'desactivado' | 'convidado' | 'removido';
export function situacaoDe(p: Pick<Perfil, 'active' | 'convite_em' | 'removido_em'>): Situacao {
  if (p.removido_em) return 'removido';
  if (p.convite_em) return 'convidado';
  return p.active ? 'activo' : 'desactivado';
}

/**
 * Só o admin gere, e nunca a si próprio. O último administrador activo não se
 * remove: nem se mostra o botão.
 */
export function accoesPerfil(p: Perfil, eu: { userId: string; papel: string }, admins: number): AccaoPerfil[] {
  if (eu.papel !== 'admin' || p.id === eu.userId) return [];
  const s = situacaoDe(p);
  if (s === 'removido') return ['repor'];
  if (s === 'convidado') return ['cancelar'];
  if (p.role === 'admin' && p.active && admins <= 1) return [];
  return ['remover'];
}

export const contarAdmins = (l: readonly Pick<Perfil, 'role' | 'active'>[]) => l.filter((p) => p.role === 'admin' && p.active).length;
