import { serverEnv } from '@/lib/config/env';
import { log } from '@/lib/log/logger';
import { criarMotor, ErroMotor, type CodigoMotor } from '@/lib/cursos/motor';
import { lerWebsite } from './leitor';
import { montar, pedidoSchema, promptProposta, respostaSchema, SCHEMA_PROPOSTA, type Dossier } from './gerar';
import type { Proposta } from '../modelo';

/**
 * O motor das propostas: a função `agoramoz_llm` da app AGORAMOZ Proposal
 * Engine (Base44), com o mesmo contrato da dos cursos (docs/PROPOSTAS-IA.md).
 * O cliente HTTP é o dos cursos; só a configuração e as mensagens mudam.
 */

export type ChamarMotor = (pedido: { tarefa: string; prompt: string; schema: object }) => Promise<unknown>;

export function motorPropostasLigado(): boolean {
  try {
    const env = serverEnv();
    return env.PROPOSTAS_ENGINE === 'base44' && Boolean(env.PROPOSTAS_FUNCTION_URL && env.PROPOSTAS_CHAVE);
  } catch {
    return false;
  }
}

const MENSAGEM: Readonly<Record<CodigoMotor, string>> = {
  desligado: 'O motor das propostas está desligado: falta PROPOSTAS_ENGINE=base44, PROPOSTAS_FUNCTION_URL e PROPOSTAS_CHAVE na Vercel (docs/PROPOSTAS-IA.md).',
  timeout: 'O motor demorou demasiado a responder. Tente de novo.',
  recusado: 'O motor recusou o pedido: o PROPOSTAS_CHAVE na Vercel e o AGORAMOZ_CHAVE no Base44 têm de ser iguais.',
  indisponivel: 'O motor está indisponível neste momento.',
  resposta_invalida: 'O motor respondeu sem JSON válido. Tente de novo.',
  sem_saldo: 'O Base44 está sem créditos de IA.',
  limite: 'Limite de pedidos do Base44 atingido. Tente daqui a pouco.',
};

export function criarMotorPropostas(): ChamarMotor {
  if (!motorPropostasLigado()) throw new ErroMotor('desligado');
  const env = serverEnv();
  const m = criarMotor({ url: env.PROPOSTAS_FUNCTION_URL!, chave: env.PROPOSTAS_CHAVE! });
  // O contrato é o mesmo; a função do Base44 não olha para a tarefa.
  return (pedido) => m(pedido as Parameters<typeof m>[0]);
}

export type RespostaGerar =
  | { readonly ok: true; readonly proposta: Proposta; readonly dossier: Dossier }
  | { readonly ok: false; readonly erro: string };

/** Lê o website, pede a proposta ao motor (uma segunda vez se o JSON não servir) e monta-a. */
export async function gerarPropostaIA(
  entrada: unknown,
  deps: { motor: ChamarMotor; fetch?: typeof fetch; hoje: string },
): Promise<RespostaGerar> {
  const e = pedidoSchema.safeParse(entrada);
  if (!e.success) return { ok: false, erro: e.error.issues[0]?.message ?? 'Pedido inválido.' };
  const p = e.data;
  const leitura = p.website ? await lerWebsite(p.website, deps.fetch) : { paginas: [], falhas: [] };

  let erroAnterior: string | undefined;
  for (let tentativa = 1; tentativa <= 2; tentativa += 1) {
    let bruto: unknown;
    try {
      bruto = await deps.motor({ tarefa: 'proposta_ia', prompt: promptProposta(p, leitura.paginas, erroAnterior), schema: SCHEMA_PROPOSTA });
    } catch (err) {
      const codigo = err instanceof ErroMotor ? err.codigo : 'indisponivel';
      log.warn('propostas.ia', { outcome: 'failed', reason: codigo, tentativa });
      return { ok: false, erro: MENSAGEM[codigo] + (err instanceof ErroMotor && err.status ? ` (HTTP ${err.status})` : '') };
    }
    const r = respostaSchema.safeParse(bruto);
    if (r.success) {
      try {
        const feito = montar(r.data, p, leitura.paginas, leitura.falhas, deps.hoje);
        log.info('propostas.ia', { outcome: 'accepted', tentativa, paginas: leitura.paginas.length });
        return { ok: true, ...feito };
      } catch {
        erroAnterior = 'textos fora dos limites';
        continue;
      }
    }
    erroAnterior = r.error.issues
      .slice(0, 5)
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    log.warn('propostas.ia', { outcome: 'retry', reason: 'esquema', tentativa });
  }
  return { ok: false, erro: 'O motor respondeu duas vezes fora do formato esperado. Tente de novo.' };
}
