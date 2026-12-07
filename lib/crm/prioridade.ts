import type { OportunidadePipeline } from './pipeline';
import { FASES_FECHADAS } from './modelo';
import type { PropostaMesa } from './mesa';

/**
 * PRIO-01 — Pontuação de leads e sequências de follow-up.
 *
 * O que o Salesforce e o HubSpot fazem com «lead scoring» e «sequences», feito
 * às claras: cada ponto tem um motivo que aparece no ecrã, e os pesos são um
 * **pressuposto** declarado, não um modelo treinado (ainda não há histórico
 * de ganhos suficiente para o treinar). As mensagens são rascunhos: uma
 * pessoa revê e envia.
 */

const DIA = 86_400_000;

export interface Pontuacao {
  readonly pontos: number;
  readonly nivel: 'quente' | 'morno' | 'frio';
  readonly motivos: readonly string[];
}

const ROTULO_FASE: Readonly<Record<string, string>> = { novo: 'novo', qualificacao: 'qualificação', proposta: 'proposta', negociacao: 'negociação' };
const PONTOS_FASE: Readonly<Record<string, number>> = { novo: 5, qualificacao: 12, proposta: 20, negociacao: 25 };
const PONTOS_TIER: Readonly<Record<string, number>> = { A: 30, B: 22, C: 12, D: 4 };

export type PropostaLigada = PropostaMesa & { readonly dealId?: string | null };

export function pontuarLead(o: OportunidadePipeline, propostas: readonly PropostaLigada[], agora: Date): Pontuacao {
  const motivos: string[] = [];
  let pontos = 0;
  const soma = (n: number, motivo: string) => {
    if (n === 0) return;
    pontos += n;
    motivos.push(`${n > 0 ? '+' : ''}${n} ${motivo}`);
  };

  // Encaixe: o diagnóstico (até 30).
  if (o.tier && PONTOS_TIER[o.tier] !== undefined) soma(PONTOS_TIER[o.tier], `diagnóstico tier ${o.tier}`);
  else if (o.score !== null) soma(Math.round(Math.min(100, Math.max(0, o.score)) * 0.3), 'pontuação do diagnóstico');

  // Avanço: a fase (até 25).
  soma(PONTOS_FASE[o.stage] ?? 0, `fase ${ROTULO_FASE[o.stage] ?? o.stage}`);

  // Actividade recente (até 20, ou -15 se parada).
  const ultima = Date.parse(o.ultima_actividade ?? o.fase_desde ?? o.created_at);
  const dias = Math.floor((agora.getTime() - ultima) / DIA);
  if (dias <= 3) soma(20, 'actividade nos últimos 3 dias');
  else if (dias <= 7) soma(12, 'actividade na última semana');
  else if (dias <= 14) soma(5, 'actividade nas últimas 2 semanas');
  else soma(-15, `parada há ${dias} dias`);

  // Compromisso: próxima acção marcada (até 10; atrasada tira).
  if (o.next_action_at) {
    if (Date.parse(o.next_action_at) < agora.getTime()) soma(-5, 'próxima acção atrasada');
    else soma(10, 'próxima acção marcada');
  } else soma(-5, 'sem próxima acção');

  // Proposta (até 10).
  const minhas = propostas.filter((p) => p.dealId === o.id);
  if (minhas.some((p) => p.estado === 'enviada')) soma(10, 'proposta enviada');
  else if (minhas.some((p) => p.estado === 'rascunho')) soma(4, 'proposta em rascunho');

  // Valor declarado (5).
  if (o.valor !== null && o.valor > 0) soma(5, 'valor estimado');

  const final = Math.max(0, Math.min(100, pontos));
  return { pontos: final, nivel: final >= 60 ? 'quente' : final >= 35 ? 'morno' : 'frio', motivos };
}

export function priorizar(ops: readonly OportunidadePipeline[], propostas: readonly PropostaLigada[], agora: Date) {
  return ops
    .filter((o) => !(FASES_FECHADAS as readonly string[]).includes(o.stage))
    .map((o) => ({ oportunidade: o, pontuacao: pontuarLead(o, propostas, agora) }))
    .sort((a, b) => b.pontuacao.pontos - a.pontuacao.pontos);
}

// ---------------------------------------------------------------------------
// Sequências de follow-up
// ---------------------------------------------------------------------------

const ola = (n: string | null) => (n ? `Olá ${n}` : 'Olá');

export interface PassoSequencia {
  readonly dia: number;
  readonly canal: 'email' | 'whatsapp' | 'chamada';
  readonly titulo: string;
  readonly rascunho: (nome: string | null, empresa: string) => string;
}

/** Passos por fase, contados a partir da última actividade. Pressuposto declarado. */
export const SEQUENCIAS: Readonly<Record<string, readonly PassoSequencia[]>> = {
  novo: [
    {
      dia: 0,
      canal: 'email',
      titulo: 'Agradecer e propor conversa',
      rascunho: (n, e) => `${ola(n)}, obrigado pelo diagnóstico da ${e}. Tem 20 minutos esta semana para revermos os resultados juntos?`,
    },
    {
      dia: 2,
      canal: 'whatsapp',
      titulo: 'Lembrete curto',
      rascunho: (n) => `${ola(n)}, aqui é da AGORAMOZ. Conseguiu ver o nosso e-mail sobre o diagnóstico?`,
    },
    {
      dia: 5,
      canal: 'chamada',
      titulo: 'Chamada de qualificação',
      rascunho: (n, e) => `Ligar ${n ? `a ${n}` : 'ao contacto'} (${e}): confirmar a necessidade, o prazo e quem decide.`,
    },
    {
      dia: 10,
      canal: 'email',
      titulo: 'Último contacto com valor',
      rascunho: (n, e) => `${ola(n)}, deixo um caso parecido ao da ${e} que pode ser útil. Se fizer sentido, marcamos uma conversa.`,
    },
  ],
  qualificacao: [
    {
      dia: 3,
      canal: 'email',
      titulo: 'Resumo da conversa e próximos passos',
      rascunho: (n) => `${ola(n)}, segue o resumo da nossa conversa e o que propomos fazer a seguir.`,
    },
    {
      dia: 7,
      canal: 'chamada',
      titulo: 'Confirmar âmbito para a proposta',
      rascunho: (n, e) => `Ligar ${n ? `a ${n}` : 'ao contacto'}: fechar o âmbito e o orçamento da ${e} para a proposta.`,
    },
  ],
  proposta: [
    {
      dia: 3,
      canal: 'email',
      titulo: 'Confirmar que recebeu a proposta',
      rascunho: (n) => `${ola(n)}, conseguiu rever a proposta? Fico disponível para esclarecer qualquer ponto.`,
    },
    {
      dia: 7,
      canal: 'whatsapp',
      titulo: 'Oferecer uma chamada curta',
      rascunho: (n) => `${ola(n)}, quer que façamos 15 minutos para passar a proposta em conjunto?`,
    },
    {
      dia: 14,
      canal: 'chamada',
      titulo: 'Perceber o que falta para decidir',
      rascunho: (n, e) => `Ligar ${n ? `a ${n}` : 'ao contacto'}: o que falta à ${e} para decidir? Objecções, prazo, orçamento.`,
    },
  ],
  negociacao: [
    {
      dia: 2,
      canal: 'email',
      titulo: 'Enviar a versão ajustada',
      rascunho: (n) => `${ola(n)}, segue a versão ajustada da proposta, com os pontos que combinámos.`,
    },
    { dia: 5, canal: 'chamada', titulo: 'Fechar', rascunho: (n) => `Ligar ${n ? `a ${n}` : 'ao contacto'}: confirmar a decisão e os passos para começar.` },
  ],
};

export interface FollowUp {
  readonly oportunidade: OportunidadePipeline;
  readonly passo: PassoSequencia;
  readonly indice: number;
  readonly total: number;
  readonly dias: number;
  readonly atraso: number;
  readonly mensagem: string;
}

/**
 * O passo devido de cada oportunidade aberta: o último cujo dia já passou
 * desde a última actividade. Registar uma actividade recomeça a contagem.
 */
export function followUpsDevidos(ops: readonly OportunidadePipeline[], agora: Date): FollowUp[] {
  const fora: FollowUp[] = [];
  for (const o of ops) {
    const passos = SEQUENCIAS[o.stage];
    if (!passos) continue;
    const dias = Math.floor((agora.getTime() - Date.parse(o.ultima_actividade ?? o.fase_desde ?? o.created_at)) / DIA);
    let indice = -1;
    passos.forEach((p, i) => {
      if (p.dia <= dias) indice = i;
    });
    if (indice < 0) continue;
    const passo = passos[indice];
    const nome = (o.contacto?.nome ?? '').trim().split(/\s+/)[0] || null;
    fora.push({
      oportunidade: o,
      passo,
      indice,
      total: passos.length,
      dias,
      atraso: dias - passo.dia,
      mensagem: passo.rascunho(nome, o.organizacao?.nome ?? 'a vossa empresa'),
    });
  }
  return fora.sort((a, b) => b.atraso - a.atraso);
}
