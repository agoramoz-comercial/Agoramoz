'use server';

import { criarMotorPropostas, gerarPropostaIA, type RespostaGerar } from '@/lib/propostas/ia/motor';

/** A mesma geração da consola, sem sessão: só com ADMIN_PREVIEW=on fora da Vercel (motor simulado local). */
export async function gerarQa(entrada: unknown): Promise<RespostaGerar> {
  if (process.env.ADMIN_PREVIEW !== 'on' || process.env.VERCEL_ENV !== undefined) return { ok: false, erro: 'Indisponível.' };
  return gerarPropostaIA(entrada, { motor: criarMotorPropostas(), hoje: '2026-12-06' });
}
