'use server';

import { requireRole } from '@/lib/auth/session';
import { ErroMotor } from '@/lib/cursos/motor';
import { criarMotorPropostas, gerarPropostaIA, type RespostaGerar } from '@/lib/propostas/ia/motor';

/**
 * Gerar uma proposta com IA. Gasta IA e lê sites de terceiros: só `admin` e
 * `comercial`. Não grava nada — o resultado abre no editor, e é lá que a
 * equipa revê e guarda (a mesma `guardarProposta` de sempre).
 */
export async function gerarPropostaComIA(entrada: unknown): Promise<RespostaGerar> {
  await requireRole(['admin', 'comercial']);
  let motor;
  try {
    motor = criarMotorPropostas();
  } catch (e) {
    return { ok: false, erro: e instanceof ErroMotor ? 'O motor das propostas está desligado (docs/PROPOSTAS-IA.md).' : 'Motor indisponível.' };
  }
  try {
    return await gerarPropostaIA(entrada, { motor, hoje: new Date(Date.now()).toISOString().slice(0, 10) });
  } catch {
    return { ok: false, erro: 'Não foi possível gerar a proposta agora. Tente de novo.' };
  }
}
