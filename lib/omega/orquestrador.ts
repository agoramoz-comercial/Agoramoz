import { z } from 'zod';
import { agentePorId } from '@/lib/admin/agentes';
import type { ChamarMotor } from '@/lib/propostas/ia/motor';
import { AGENTES_OMEGA, agenteOmega, executavel, SAIDA_JSON, saidaExecucaoSchema, type AgenteOmega, type SaidaExecucao } from './registo-agentes';

/**
 * OMX-ORQ — OMEGA Master Orchestrator (§5, §7). Recebe um objectivo, escolhe
 * a MENOR equipa de agentes executáveis e corre cada um pelo motor de IA com
 * saída validada por zod. Acções externas nunca correm aqui: voltam como
 * pedidos de aprovação. Nada é declarado executado sem resposta real.
 */

export const MAX_EQUIPA = 4;

const PISTAS: readonly [RegExp, string][] = [
  [/diagn[oó]stic|gargalo|situa[cç][aã]o/i, 'OX-02'],
  [/mercado|segment|procura|tamanho/i, 'OX-04'],
  [/concorr|competi/i, 'OX-05'],
  [/cliente|persona|dor(es)?\b|obje[cç]/i, 'OX-06'],
  [/financ|margem|pre[cç]o|custo|receita|viabilidade/i, 'OX-07'],
  [/modelo de neg|oferta/i, 'OX-08'],
  [/estrat[eé]gi|180 dias|plano/i, 'OX-09'],
  [/implement|executar|tarefas/i, 'OX-10'],
  [/pipeline|oportunidade|vendas|comercial/i, 'OX-13'],
  [/lead|qualific/i, 'OX-19'],
  [/linkedin|post|conte[uú]do|artigo/i, 'OX-16'],
  [/marketing|campanha|canal/i, 'OX-21'],
  [/tecnolog|arquitect|integra/i, 'OX-25'],
  [/automa[cç]|agente|workflow|n8n/i, 'OX-26'],
  [/legal|contrato|conformidade|lei/i, 'OX-29'],
  [/risco/i, 'OX-30'],
];

/** Equipa mínima por pistas no texto (sem IA), sempre com o Red Team ou o QA a fechar. */
export function equipaHeuristica(objectivo: string): string[] {
  const escolhidos: string[] = [];
  for (const [re, id] of PISTAS) if (re.test(objectivo) && !escolhidos.includes(id)) escolhidos.push(id);
  const nucleo = escolhidos.slice(0, MAX_EQUIPA - 1);
  if (!nucleo.length) nucleo.push('OX-09');
  nucleo.push(nucleo.length > 1 ? 'OX-32' : 'OX-31');
  return nucleo;
}

const respostaEquipaSchema = z.object({
  agentes: z
    .array(z.string().regex(/^OX-\d{2}$/))
    .min(1)
    .max(MAX_EQUIPA + 2),
  justificacao: z.string().trim().min(5).max(800),
});
const SCHEMA_EQUIPA = z.toJSONSchema(respostaEquipaSchema, { target: 'draft-7', io: 'input' });

/** Só agentes que existem e são executáveis; sem repetidos; no máximo MAX_EQUIPA. */
export function validarEquipa(ids: readonly string[]): { executaveis: AgenteOmega[]; recusados: string[] } {
  const executaveis: AgenteOmega[] = [];
  const recusados: string[] = [];
  for (const id of ids) {
    const a = agenteOmega(id);
    if (!a || id === 'OX-01' || executaveis.some((x) => x.id === id)) continue;
    if (!executavel(a)) recusados.push(id);
    else if (executaveis.length < MAX_EQUIPA) executaveis.push(a);
  }
  return { executaveis, recusados };
}

export type PlanoEquipa = { equipa: AgenteOmega[]; recusados: string[]; justificacao: string; origem: 'motor' | 'heuristica' };

export async function planearEquipa(objectivo: string, motor: ChamarMotor | null): Promise<PlanoEquipa> {
  if (motor) {
    const lista = AGENTES_OMEGA.filter((a) => a.id !== 'OX-01')
      .map((a) => `${a.id} ${a.nome} [${a.estado_impl}]: ${a.objectivo}`)
      .join('\n');
    try {
      const bruto = await motor({
        tarefa: 'omega_equipa',
        schema: SCHEMA_EQUIPA,
        prompt: [
          'És o OMEGA Master Orchestrator da AGORAMOZ.',
          `Escolhe a MENOR equipa (1 a ${MAX_EQUIPA}) de agentes IMPLEMENTED para cumprir o objectivo. Não escolhas agentes PENDING ou BLOCKED.`,
          'Responde só em JSON: {"agentes": ["OX-.."], "justificacao": "..."}.',
          `Objectivo: ${objectivo}`,
          `Agentes:\n${lista}`,
        ].join('\n\n'),
      });
      const r = respostaEquipaSchema.safeParse(bruto);
      if (r.success) {
        const v = validarEquipa(r.data.agentes);
        if (v.executaveis.length) return { equipa: v.executaveis, recusados: v.recusados, justificacao: r.data.justificacao, origem: 'motor' };
      }
    } catch {
      // cai para a heurística; o motor indisponível não impede o plano
    }
  }
  const v = validarEquipa(equipaHeuristica(objectivo));
  return {
    equipa: v.executaveis,
    recusados: v.recusados,
    justificacao: 'Escolhida por pistas no texto do objectivo (motor de IA indisponível ou resposta inválida).',
    origem: 'heuristica',
  };
}

export function promptAgente(a: AgenteOmega, objectivo: string, contexto: string, erroAnterior?: string): string {
  const base = a.agente_base ? agentePorId(a.agente_base) : undefined;
  return [
    `És o agente ${a.id} «${a.nome}» do sistema ZABATAINA OMEGA X da AGORAMOZ.`,
    `Objectivo do agente: ${a.objectivo}`,
    base ? `Contrato de base (${base.id} ${base.papel}): ${base.objectivo}\nAceitação: ${base.aceitacao}` : '',
    `Proibido: ${a.contrato.prohibited_actions.join('; ')}.`,
    'Regras: não inventes números, clientes nem fontes. Marca cada afirmação com VERIFIED, ESTIMATE, ASSUMPTION, HYPOTHESIS ou UNKNOWN. Se uma acção exige contacto externo, pagamento, compromisso legal ou mudança em produção, NÃO a executes: lista-a em accoes_externas.',
    'Responde só com JSON válido no formato pedido.',
    `Tarefa: ${objectivo}`,
    contexto ? `Contexto:\n${contexto}` : '',
    erroAnterior ? `A tua resposta anterior foi recusada: ${erroAnterior}. Corrige o formato.` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

export type ResultadoAgente = { ok: true; saida: SaidaExecucao } | { ok: false; erro: string; codigo: 'motor' | 'formato' | 'nao_executavel' };

/** Corre um agente: duas tentativas se o formato falhar; erro do motor devolve-se tal como é. */
export async function correrAgente(a: AgenteOmega, objectivo: string, contexto: string, motor: ChamarMotor): Promise<ResultadoAgente> {
  if (!executavel(a)) return { ok: false, erro: a.bloqueio ?? 'Agente sem execução implementada.', codigo: 'nao_executavel' };
  let erroAnterior: string | undefined;
  for (let t = 1; t <= 2; t += 1) {
    let bruto: unknown;
    try {
      bruto = await motor({ tarefa: `omega_${a.id}`, prompt: promptAgente(a, objectivo, contexto, erroAnterior), schema: SAIDA_JSON });
    } catch (e) {
      const codigo = e && typeof e === 'object' && 'codigo' in e ? String((e as { codigo: unknown }).codigo) : 'indisponivel';
      return { ok: false, erro: `Motor de IA: ${codigo}`, codigo: 'motor' };
    }
    const r = saidaExecucaoSchema.safeParse(bruto);
    if (r.success) return { ok: true, saida: r.data };
    erroAnterior = r.error.issues
      .slice(0, 3)
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
  }
  return { ok: false, erro: `Saída inválida: ${erroAnterior}`, codigo: 'formato' };
}
