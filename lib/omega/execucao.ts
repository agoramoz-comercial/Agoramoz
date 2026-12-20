import { createHash } from 'node:crypto';

/**
 * OMX-EX — Motor de execução: máquina de estados, tentativas com backoff,
 * idempotência e cancelamento. Código puro; a base (0046) repete as mesmas
 * transições em `omega_transicao_valida`, para que nenhum atalho as contorne.
 */

export const ESTADOS = [
  'CREATED',
  'VALIDATED',
  'QUEUED',
  'RUNNING',
  'WAITING_FOR_DEPENDENCY',
  'WAITING_FOR_APPROVAL',
  'SUCCEEDED',
  'FAILED',
  'BLOCKED',
  'CANCELLED',
] as const;
export type EstadoExecucao = (typeof ESTADOS)[number];

export const TRANSICOES: Readonly<Record<EstadoExecucao, readonly EstadoExecucao[]>> = {
  CREATED: ['VALIDATED', 'BLOCKED', 'CANCELLED'],
  VALIDATED: ['QUEUED', 'WAITING_FOR_APPROVAL', 'CANCELLED'],
  QUEUED: ['RUNNING', 'WAITING_FOR_DEPENDENCY', 'CANCELLED'],
  WAITING_FOR_DEPENDENCY: ['QUEUED', 'CANCELLED'],
  WAITING_FOR_APPROVAL: ['QUEUED', 'CANCELLED'],
  RUNNING: ['SUCCEEDED', 'FAILED', 'WAITING_FOR_APPROVAL', 'BLOCKED', 'QUEUED'],
  SUCCEEDED: [],
  FAILED: ['QUEUED', 'CANCELLED'],
  BLOCKED: ['QUEUED', 'CANCELLED'],
  CANCELLED: [],
};

export const TERMINAIS: readonly EstadoExecucao[] = ['SUCCEEDED', 'CANCELLED'];

export function podeTransitar(de: EstadoExecucao, para: EstadoExecucao): boolean {
  return TRANSICOES[de].includes(para);
}

export function podeCancelar(e: EstadoExecucao): boolean {
  return podeTransitar(e, 'CANCELLED');
}

/**
 * Repetir só é seguro para trabalho interno (idempotente). Uma acção externa
 * que falhou pode ter chegado ao fornecedor: nunca se repete sem confirmar.
 */
export function podeRepetir(e: { estado: EstadoExecucao; tentativas: number; max_tentativas: number; externa: boolean }): boolean {
  if (e.externa) return false;
  if (e.estado !== 'FAILED' && e.estado !== 'BLOCKED') return false;
  return e.tentativas < e.max_tentativas;
}

/** Backoff exponencial em segundos: 30, 60, 120… até 1 hora (igual à 0046). */
export function atrasoSegundos(tentativa: number): number {
  return Math.min(3600, 30 * 2 ** Math.max(tentativa - 1, 0));
}

/** A mesma intenção, no mesmo dia, pelo mesmo agente, dá a mesma chave. */
export function chaveIdempotencia(agente: string, objectivo: string, dia: string): string {
  const normal = objectivo.trim().toLowerCase().replace(/\s+/g, ' ');
  return createHash('sha256').update(`${agente}|${dia}|${normal}`).digest('hex').slice(0, 40);
}

export const ROTULO_ESTADO: Readonly<Record<EstadoExecucao, { texto: string; tom: 'neutro' | 'espera' | 'bom' | 'mau' | 'aviso' }>> = {
  CREATED: { texto: 'Criada', tom: 'neutro' },
  VALIDATED: { texto: 'Validada', tom: 'neutro' },
  QUEUED: { texto: 'Em fila', tom: 'espera' },
  RUNNING: { texto: 'A correr', tom: 'espera' },
  WAITING_FOR_DEPENDENCY: { texto: 'Espera dependência', tom: 'espera' },
  WAITING_FOR_APPROVAL: { texto: 'Espera aprovação', tom: 'aviso' },
  SUCCEEDED: { texto: 'Concluída', tom: 'bom' },
  FAILED: { texto: 'Falhou', tom: 'mau' },
  BLOCKED: { texto: 'Bloqueada', tom: 'mau' },
  CANCELLED: { texto: 'Cancelada', tom: 'neutro' },
};
