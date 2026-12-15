import type { Papel } from './session';

/**
 * ACESSO-01 — O que cada papel vê na consola.
 * - admin e leitura: tudo, como antes;
 * - comercial (colaboradores): só CRM (pipeline, contactos, organizações),
 *   propostas e reuniões (agenda), mais o seu onboarding e a sua conta.
 * Fora disso, a consola leva-a de volta ao início. As escritas continuam a
 * verificar o papel na base.
 */

export const INICIO = '/admin/inicio';

export const ROTAS_COMERCIAL = [
  INICIO,
  '/admin/guia',
  '/admin/oportunidades',
  '/admin/contactos',
  '/admin/organizacoes',
  '/admin/propostas',
  '/admin/diagnosticos-completos',
  '/admin/diagnostico-relatorio',
  '/admin/agenda',
  '/admin/linkedin',
  '/admin/casos',
  '/admin/conta',
] as const;

export function rotaPermitida(papel: Papel | string, caminho: string): boolean {
  if (papel !== 'comercial') return true;
  const c = caminho.replace(/\/+$/, '') || '/';
  return ROTAS_COMERCIAL.some((r) => c === r || c.startsWith(`${r}/`));
}

/** Filtra as entradas da navegação pelo mesmo critério. */
export function filtrarPorPapel<G extends { entradas: readonly { href: string }[] }>(papel: Papel | string, grupos: readonly G[]): G[] {
  return grupos.map((g) => ({ ...g, entradas: g.entradas.filter((e) => rotaPermitida(papel, e.href)) })).filter((g) => g.entradas.length > 0);
}
