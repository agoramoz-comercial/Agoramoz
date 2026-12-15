import type { Texto } from '@/content/types';

/**
 * Catálogo da AGORAMOZ Skills Store.
 *
 * **O preço só existe aqui.** O browser envia o `id` do produto; o servidor lê
 * o preço deste ficheiro para criar a ordem PayPal e volta a conferi-lo na
 * captura. Nenhum valor vindo do cliente é usado.
 *
 * Oferta no modelo Grand Slam Offer (Hormozi): resultado sonhado, probabilidade
 * percebida, tempo até ao resultado e esforço. Cada produto junta o núcleo, os
 * bónus que resolvem os obstáculos seguintes e uma garantia.
 *
 * [ASSUMPTION] Preços, bónus e garantia são propostas, até a direção os
 * confirmar. Enquanto `precoConfirmado` for `false`, o botão de compra fica
 * desligado. Não há testemunhos nem números de clientes: não os temos.
 */

export type TipoProduto = 'skill' | 'pacote' | 'servico';

export interface Produto {
  readonly id: string;
  readonly tipo: TipoProduto;
  readonly nome: string;
  readonly linha: Texto;
  readonly resultado: Texto;
  readonly descricao: Texto;
  /** Preço em cêntimos de dólar (USD). */
  readonly precoCents: number;
  readonly precoConfirmado: boolean;
  readonly recebe: readonly Texto[];
  readonly bonus: readonly Texto[];
  readonly garantia: Texto;
  readonly entrega: Texto;
  readonly requisitos: Texto;
  /** Ficheiros no bucket privado (vazio num serviço sem download). */
  readonly ficheiros: readonly string[];
  /** Cor de destaque do cartão (tons da marca). */
  readonly cor: 'azul' | 'verde' | 'amarelo' | 'tinta';
  /** `false` tira o produto da loja, do admin e do sitemap, sem apagar nada na base. */
  readonly activo?: boolean;
  /** Urgência verdadeira (prazo ou capacidade que a equipa cumpre). */
  readonly urgencia?: Texto;
  /**
   * Preço normal (âncora) em cêntimos. Só existe com `ofertaAte`: até essa data
   * vale `precoCents` (oferta de lançamento); depois o servidor cobra este
   * preço sozinho. Assim o «preço normal» é verdadeiro, não decorativo.
   */
  readonly precoNormalCents?: number;
  /** Último dia da oferta (AAAA-MM-DD, fim do dia em Maputo). */
  readonly ofertaAte?: string;
}

/** Fim da oferta de lançamento do Diagnóstico Express. [ASSUMPTION] a direcção confirma a data. */
export const OFERTA_EXPRESS_ATE = '2027-01-31';

/** A oferta ainda está em vigor? (fim do dia em Maputo, UTC+2). */
export function ofertaActiva(p: Pick<Produto, 'ofertaAte'>, agora: Date = new Date()): boolean {
  if (!p.ofertaAte) return false;
  return agora.getTime() <= Date.parse(`${p.ofertaAte}T23:59:59+02:00`);
}

/** O preço a cobrar agora: o da oferta até ao fim do prazo, o normal depois. */
export function precoEfectivoCents(p: Pick<Produto, 'precoCents' | 'precoNormalCents' | 'ofertaAte'>, agora: Date = new Date()): number {
  if (!p.ofertaAte || !p.precoNormalCents || ofertaActiva(p, agora)) return p.precoCents;
  return Math.max(p.precoCents, p.precoNormalCents);
}

const ENTREGA_DOWNLOAD: Texto = {
  pt: 'Logo após o pagamento, recebe por e-mail uma ligação privada de download, válida 7 dias e até 5 transferências.',
  en: 'Right after payment you receive a private download link by email, valid for 7 days and up to 5 downloads.',
};

const REQUISITOS_SKILL: Texto = {
  pt: 'Claude Code ou Claude com suporte a skills. A instalação é copiar a pasta para `.claude/skills/` no seu projeto.',
  en: 'Claude Code, or Claude with skills support. Installing means copying the folder into `.claude/skills/` in your project.',
};

const GARANTIA_SKILL: Texto = {
  pt: 'Garantia de instalação de 14 dias: se não a conseguir pôr a funcionar com o guia, ajudamos numa chamada; se mesmo assim não funcionar, devolvemos o valor. [Proposta]',
  en: '14-day installation guarantee: if you cannot get it running with the guide, we help you on a call; if it still does not work, we refund you. [Proposal]',
};

const BONUS_SKILL: readonly Texto[] = [
  { pt: 'Guia de instalação passo a passo (PT e EN)', en: 'Step-by-step installation guide (PT and EN)' },
  { pt: 'Exemplos de pedidos prontos a copiar', en: 'Ready-to-copy example prompts' },
  { pt: 'Actualizações da versão durante 12 meses', en: 'Version updates for 12 months' },
];

// ── Diagnóstico produtizado (Grand Slam Offer) ─────────────────────────────
// Resultado sonhado: saber exactamente o que trava o crescimento e o que fazer
// nos próximos 90 dias, com números. Probabilidade: método ZABATAINA com
// evidência etiquetada e garantia. Tempo: 10 dias úteis. Esforço: uma
// entrevista; o resto é connosco. O diagnóstico online gratuito passa a bónus
// (adianta a entrevista) e a urgência é real: o crédito tem prazo e a agenda
// tem um número fixo de vagas por mês, que a equipa cumpre.

const REQUISITOS_DIAGNOSTICO: Texto = {
  pt: 'Uma pessoa com decisão na empresa disponível para a entrevista, e acesso aos números básicos (vendas, custos, clientes). Funciona em Moçambique e fora, em português ou inglês.',
  en: 'One decision-maker available for the interview, and access to the basic numbers (sales, costs, customers). Works in Mozambique and abroad, in Portuguese or English.',
};

const ENTREGA_DIAGNOSTICO: Texto = {
  pt: 'Logo após o pagamento recebe por e-mail o recibo e a ligação do Cal.com para marcar a videochamada. Na chamada respondemos juntos ao diagnóstico, sem formulários para preencher sozinho. O relatório completo chega em até 10 dias úteis, seguido da sessão de apresentação.',
  en: 'Right after payment you receive the receipt and a Cal.com link to book the video call by email. On the call we answer the diagnosis together, with no forms to fill in alone. The full report arrives within 10 working days, followed by the walkthrough session.',
};

const DIAGNOSTICOS: readonly Produto[] = [
  {
    id: 'diagnostico-express',
    tipo: 'servico',
    nome: 'Diagnóstico Express',
    linha: { pt: 'Chamada de 30 minutos com a equipa AGORAMOZ', en: 'A 30-minute call with the AGORAMOZ team' },
    resultado: {
      pt: 'Em 30 minutos, a leitura das suas respostas ao diagnóstico online e as 3 prioridades por onde começar, ditas por quem faz isto todos os dias.',
      en: 'In 30 minutes, a reading of your online diagnosis answers and the 3 priorities to start with, from people who do this every day.',
    },
    descricao: {
      pt: 'Responde ao diagnóstico online (gratuito), paga a oferta de lançamento e marca a chamada de vídeo. Na chamada lemos consigo as respostas, apontamos o gargalo mais provável e dizemos o que faríamos primeiro. Se quiser ir mais fundo, o valor pago desconta no Diagnóstico Completo.',
      en: 'Answer the free online diagnosis, pay the launch offer and book the video call. On the call we go through your answers with you, point to the most likely bottleneck and tell you what we would do first. If you want to go deeper, what you paid is credited towards the Full Diagnosis.',
    },
    precoCents: 100,
    precoNormalCents: 9900,
    ofertaAte: OFERTA_EXPRESS_ATE,
    precoConfirmado: false,
    recebe: [
      { pt: 'Chamada de vídeo de 30 minutos com a equipa (marcação pelo Cal.com)', en: '30-minute video call with the team (booked through Cal.com)' },
      { pt: 'Leitura das suas respostas ao diagnóstico online', en: 'A reading of your online diagnosis answers' },
      { pt: 'As 3 prioridades por onde começar, com o gargalo mais provável', en: 'The 3 priorities to start with, and the most likely bottleneck' },
      { pt: 'Resumo por e-mail no próprio dia', en: 'Email summary on the same day' },
    ],
    bonus: [
      { pt: 'Bónus 1: o diagnóstico online gratuito, ligado ao seu processo', en: 'Bonus 1: the free online diagnosis, linked to your case' },
      { pt: 'Bónus 2: o valor pago desconta por inteiro no Diagnóstico Completo', en: 'Bonus 2: the full amount is credited towards the Full Diagnosis' },
    ],
    garantia: {
      pt: 'Se a chamada não lhe der pelo menos uma prioridade clara, devolvemos o valor. Sem perguntas. [Proposta]',
      en: 'If the call does not give you at least one clear priority, we refund you. No questions asked. [Proposal]',
    },
    urgencia: {
      pt: 'Oferta de lançamento: US$ 1 até 31 de Janeiro de 2027. Depois passa ao preço normal de US$ 99.',
      en: 'Launch offer: US$ 1 until 31 January 2027. After that it returns to the normal price of US$ 99.',
    },
    entrega: {
      pt: 'Logo após o pagamento recebe por e-mail a ligação para marcar a chamada de vídeo (Cal.com) e o diagnóstico online para responder antes.',
      en: 'Right after payment you get an email with the link to book the video call (Cal.com) and the online diagnosis to answer beforehand.',
    },
    requisitos: {
      pt: 'Uma pessoa com decisão na empresa, 30 minutos e uma ligação à internet para a videochamada.',
      en: 'One decision-maker, 30 minutes and an internet connection for the video call.',
    },
    ficheiros: [],
    cor: 'amarelo',
  },
  {
    id: 'diagnostico-completo',
    tipo: 'servico',
    nome: 'Diagnóstico Completo ZABATAINA',
    linha: { pt: 'O diagnóstico de negócio que prometemos, feito pela equipa', en: 'The business diagnosis we promised, done by our team' },
    resultado: {
      pt: 'Saiba em 10 dias úteis o que trava o crescimento da sua empresa e as 3 decisões que valem mais nos próximos 90 dias, com números.',
      en: 'Find out in 10 working days what is holding your business back and the 3 decisions worth most in the next 90 days, with numbers.',
    },
    descricao: {
      pt: 'Entrevista estruturada com a direcção, análise das oito áreas do método ZABATAINA (mercado, oferta, vendas, marketing, operações, finanças, tecnologia e equipa) e um relatório executivo em A4 onde cada número leva a sua fonte. Termina com um plano de 90 dias priorizado e uma sessão para o pôr em marcha.',
      en: 'A structured interview with leadership, analysis of the eight ZABATAINA areas (market, offer, sales, marketing, operations, finance, technology and team) and an A4 executive report where every number carries its source. It ends with a prioritised 90-day plan and a session to get it moving.',
    },
    precoCents: 29700,
    precoConfirmado: false,
    recebe: [
      { pt: 'Entrevista de diagnóstico com a direcção (90 min, online ou em Maputo)', en: 'Diagnostic interview with leadership (90 min, online or in Maputo)' },
      { pt: 'Análise das 8 áreas com o gargalo principal identificado', en: 'Analysis of the 8 areas with the main bottleneck identified' },
      { pt: 'Relatório executivo A4: conclusão numa página, evidência etiquetada E1–E4', en: 'A4 executive report: conclusion on one page, evidence tagged E1–E4' },
      { pt: 'Plano de 90 dias com as 3 decisões prioritárias, responsáveis e metas', en: '90-day plan with the 3 priority decisions, owners and targets' },
      { pt: 'Sessão de apresentação e perguntas (60 min)', en: 'Walkthrough and Q&A session (60 min)' },
    ],
    bonus: [
      {
        pt: 'Bónus 1: o diagnóstico online gratuito, ligado ao seu processo (responde antes e a entrevista vai directa ao que importa)',
        en: 'Bonus 1: the free online diagnosis, linked to your case (answer it first and the interview goes straight to what matters)',
      },
      {
        pt: 'Bónus 2: matemática de viabilidade (meta reversa, ponto de equilíbrio e cenários) para a sua meta de receita',
        en: 'Bonus 2: feasibility maths (reverse target, break-even and scenarios) for your revenue goal',
      },
      {
        pt: 'Bónus 3: o valor pago desconta por inteiro num projecto de implementação contratado em 30 dias',
        en: 'Bonus 3: the full fee is credited against an implementation project signed within 30 days',
      },
      { pt: 'Bónus 4: 30 dias de dúvidas por e-mail depois da apresentação', en: 'Bonus 4: 30 days of email questions after the walkthrough' },
    ],
    garantia: {
      pt: 'Se o relatório não lhe der pelo menos 3 acções concretas, com números e responsável, devolvemos o valor total. Basta pedir até 7 dias depois da apresentação. [Proposta]',
      en: 'If the report does not give you at least 3 concrete actions, with numbers and an owner, we refund the full fee. Just ask within 7 days of the walkthrough. [Proposal]',
    },
    urgencia: {
      pt: 'Fazemos um número limitado de diagnósticos por mês para cumprir os 10 dias úteis. O crédito do bónus 3 vale 30 dias a partir da apresentação.',
      en: 'We take a limited number of diagnoses per month to keep the 10-working-day promise. The bonus 3 credit is valid for 30 days from the walkthrough.',
    },
    entrega: ENTREGA_DIAGNOSTICO,
    requisitos: REQUISITOS_DIAGNOSTICO,
    ficheiros: [],
    cor: 'azul',
  },
  {
    id: 'diagnostico-90-dias',
    tipo: 'servico',
    nome: 'Diagnóstico + 90 Dias',
    linha: { pt: 'Diagnóstico completo e acompanhamento da execução', en: 'Full diagnosis plus execution follow-up' },
    resultado: {
      pt: 'O diagnóstico completo e a equipa AGORAMOZ ao seu lado durante 90 dias, para que as 3 decisões passem do papel para os números.',
      en: 'The full diagnosis plus the AGORAMOZ team beside you for 90 days, so the 3 decisions move from paper into the numbers.',
    },
    descricao: {
      pt: 'Tudo o que vem no Diagnóstico Completo, mais três sessões mensais de acompanhamento em que medimos os indicadores do plano, corrigimos o rumo e actualizamos as prioridades.',
      en: 'Everything in the Full Diagnosis, plus three monthly follow-up sessions where we measure the plan’s indicators, correct course and update priorities.',
    },
    precoCents: 99700,
    precoConfirmado: false,
    recebe: [
      { pt: 'Tudo o que vem no Diagnóstico Completo ZABATAINA', en: 'Everything in the Full ZABATAINA Diagnosis' },
      { pt: '3 sessões mensais de acompanhamento (60 min cada)', en: '3 monthly follow-up sessions (60 min each)' },
      { pt: 'Painel de indicadores do plano, actualizado a cada sessão', en: 'Plan indicator dashboard, updated at each session' },
      { pt: 'Revisão do plano ao dia 45, com novas prioridades se for preciso', en: 'Plan review on day 45, with new priorities if needed' },
    ],
    bonus: [
      {
        pt: 'Bónus 1: o diagnóstico online gratuito, ligado ao seu processo',
        en: 'Bonus 1: the free online diagnosis, linked to your case',
      },
      { pt: 'Bónus 2: matemática de viabilidade para a sua meta de receita', en: 'Bonus 2: feasibility maths for your revenue goal' },
      { pt: 'Bónus 3: dúvidas por e-mail durante os 90 dias', en: 'Bonus 3: email questions throughout the 90 days' },
      {
        pt: 'Bónus 4: o valor pago desconta por inteiro num projecto de implementação contratado até ao fim dos 90 dias',
        en: 'Bonus 4: the full fee is credited against an implementation project signed before the 90 days end',
      },
    ],
    garantia: {
      pt: 'Se depois da apresentação do diagnóstico não quiser continuar, devolvemos a parte do acompanhamento. [Proposta]',
      en: 'If after the diagnosis walkthrough you do not want to continue, we refund the follow-up part. [Proposal]',
    },
    urgencia: {
      pt: 'O acompanhamento tem vagas contadas por trimestre, porque cada empresa tem a mesma equipa do princípio ao fim.',
      en: 'Follow-up places are counted per quarter, because each company keeps the same team from start to finish.',
    },
    entrega: ENTREGA_DIAGNOSTICO,
    requisitos: REQUISITOS_DIAGNOSTICO,
    ficheiros: [],
    cor: 'tinta',
  },
];

export const TODOS_PRODUTOS: readonly Produto[] = [
  {
    id: 'codeforge-3000',
    tipo: 'skill',
    nome: 'CODEFORGE 3000',
    linha: { pt: 'Skill de engenharia de software', en: 'Software engineering skill' },
    resultado: {
      pt: 'Software construído com requisitos, testes e barreiras de qualidade, sem botões mortos.',
      en: 'Software built with requirements, tests and quality gates, with no dead buttons.',
    },
    descricao: {
      pt: 'Sistema operativo de engenharia para o Claude: requisitos com IDs e rastreabilidade, contratos de fluxo para cada componente interactivo, testes ligados a requisitos, análise de impacto, ciclos de build e correcção com orçamento de tentativas, barreiras de aprovação e verificação de segredos.',
      en: 'An engineering operating system for Claude: requirements with IDs and traceability, flow contracts for every interactive component, tests linked to requirements, impact analysis, build-and-repair loops with attempt budgets, approval gates and secret scanning.',
    },
    precoCents: 9700,
    precoConfirmado: false,
    recebe: [
      { pt: 'A skill completa, com os scripts do motor', en: 'The complete skill, with the engine scripts' },
      { pt: 'Scanners do repositório, de fluxos e de segredos', en: 'Repository, flow and secret scanners' },
      { pt: 'Painel de observabilidade de engenharia', en: 'Engineering observability dashboard' },
    ],
    bonus: BONUS_SKILL,
    garantia: GARANTIA_SKILL,
    entrega: ENTREGA_DOWNLOAD,
    requisitos: REQUISITOS_SKILL,
    ficheiros: ['codeforge-3000.zip'],
    cor: 'azul',
    activo: false,
  },
  {
    id: 'wie-x',
    tipo: 'skill',
    nome: 'WIE-X',
    linha: { pt: 'Inteligência de engenharia', en: 'Engineering intelligence' },
    resultado: {
      pt: 'De uma ideia a um plano técnico investigado, com blueprint e prompts prontos a executar.',
      en: 'From an idea to a researched technical plan, with a blueprint and prompts ready to run.',
    },
    descricao: {
      pt: 'Transforma ideias, requisitos e problemas em soluções investigadas, planeadas, testadas e documentadas: websites, apps, SaaS, agentes de IA, automações, integrações, engenharia de prompts e auditorias técnicas.',
      en: 'Turns ideas, requirements and problems into researched, planned, tested and documented solutions: websites, apps, SaaS, AI agents, automations, integrations, prompt engineering and technical audits.',
    },
    precoCents: 9700,
    precoConfirmado: false,
    recebe: [
      { pt: 'A skill completa, com o encaminhamento por categoria e complexidade', en: 'The complete skill, with routing by category and complexity' },
      { pt: 'Modelos de blueprint e de prompt mestre', en: 'Blueprint and master-prompt templates' },
      { pt: 'Listas de verificação de segurança, QA e Red Team', en: 'Security, QA and Red Team checklists' },
    ],
    bonus: BONUS_SKILL,
    garantia: GARANTIA_SKILL,
    entrega: ENTREGA_DOWNLOAD,
    requisitos: REQUISITOS_SKILL,
    ficheiros: ['wie-x.zip'],
    cor: 'verde',
    activo: false,
  },
  {
    id: 'zabataina-3000',
    tipo: 'skill',
    nome: 'ZABATAINA 3000',
    linha: { pt: 'Inteligência de negócio e estratégia', en: 'Business intelligence and strategy' },
    resultado: {
      pt: 'Um diagnóstico de negócio, uma oferta e um plano de 180 dias, em relatórios A4 editoriais.',
      en: 'A business diagnosis, an offer and a 180-day plan, as editorial A4 reports.',
    },
    descricao: {
      pt: 'Diagnóstico da empresa, viabilidade de objectivos de US$1M, mercado, clientes e finanças, ofertas e preços, plano de 180 dias, marketing, vendas e operações, com execução tarefa a tarefa e documentos A4 no design editorial ZABATAINA.',
      en: 'Company diagnosis, feasibility of US$1M goals, market, customers and finance, offers and pricing, a 180-day plan, marketing, sales and operations, with task-by-task execution and A4 documents in the ZABATAINA editorial design.',
    },
    precoCents: 9700,
    precoConfirmado: false,
    recebe: [
      { pt: 'A skill completa, com o motor de processos', en: 'The complete skill, with the process engine' },
      { pt: 'Motor de relatórios A4 (resumo executivo, plano, proposta)', en: 'A4 report engine (executive brief, plan, proposal)' },
      { pt: 'Comandos de continuidade (STATUS, NEXT, RESUME)', en: 'Continuity commands (STATUS, NEXT, RESUME)' },
    ],
    bonus: BONUS_SKILL,
    garantia: GARANTIA_SKILL,
    entrega: ENTREGA_DOWNLOAD,
    requisitos: REQUISITOS_SKILL,
    ficheiros: ['zabataina-3000.zip'],
    cor: 'amarelo',
    activo: false,
  },
  {
    id: 'pacote-zabataina',
    tipo: 'pacote',
    nome: 'Pacote ZABATAINA',
    linha: { pt: 'As três skills juntas', en: 'All three skills together' },
    resultado: {
      pt: 'Negócio, planeamento técnico e engenharia ligados no mesmo sistema, do diagnóstico ao software.',
      en: 'Business, technical planning and engineering connected in one system, from diagnosis to software.',
    },
    descricao: {
      pt: 'CODEFORGE 3000, WIE-X e ZABATAINA 3000, pensadas para trabalhar em sequência: a ZABATAINA define o que vale a pena fazer, a WIE-X planeia e a CODEFORGE constrói com qualidade.',
      en: 'CODEFORGE 3000, WIE-X and ZABATAINA 3000, designed to work in sequence: ZABATAINA decides what is worth doing, WIE-X plans it and CODEFORGE builds it to standard.',
    },
    precoCents: 24700,
    precoConfirmado: false,
    recebe: [
      { pt: 'As três skills completas', en: 'All three complete skills' },
      { pt: 'Guia do fluxo entre as três (do diagnóstico ao deploy)', en: 'Guide to the flow between the three (from diagnosis to deploy)' },
    ],
    bonus: [...BONUS_SKILL, { pt: 'Ficheiro CLAUDE.md de exemplo que liga as três', en: 'Sample CLAUDE.md file that wires the three together' }],
    garantia: GARANTIA_SKILL,
    entrega: ENTREGA_DOWNLOAD,
    requisitos: REQUISITOS_SKILL,
    ficheiros: ['codeforge-3000.zip', 'wie-x.zip', 'zabataina-3000.zip'],
    cor: 'tinta',
    activo: false,
  },
  {
    id: 'arranque-guiado',
    tipo: 'servico',
    nome: 'Arranque Guiado',
    linha: { pt: 'Pacote + instalação com a equipa AGORAMOZ', en: 'Bundle + setup with the AGORAMOZ team' },
    resultado: {
      pt: 'As três skills instaladas e a funcionar no seu projecto, com a sua equipa a saber usá-las.',
      en: 'All three skills installed and running in your project, with your team knowing how to use them.',
    },
    descricao: {
      pt: 'O Pacote ZABATAINA mais duas sessões em directo com a equipa AGORAMOZ: instalação no seu repositório e uma primeira tarefa real feita em conjunto.',
      en: 'The ZABATAINA Bundle plus two live sessions with the AGORAMOZ team: installation in your repository and a first real task done together.',
    },
    precoCents: 69700,
    precoConfirmado: false,
    recebe: [
      { pt: 'Tudo o que vem no Pacote ZABATAINA', en: 'Everything in the ZABATAINA Bundle' },
      { pt: 'Sessão 1 (60 min): instalação e configuração no seu projecto', en: 'Session 1 (60 min): installation and setup in your project' },
      { pt: 'Sessão 2 (60 min): uma tarefa real feita em conjunto', en: 'Session 2 (60 min): one real task done together' },
    ],
    bonus: [
      { pt: '30 dias de dúvidas por e-mail', en: '30 days of questions by email' },
      { pt: 'Resumo escrito das decisões de cada sessão', en: 'Written summary of each session’s decisions' },
    ],
    garantia: {
      pt: 'Se depois da primeira sessão não vir valor, devolvemos o valor total. [Proposta]',
      en: 'If you see no value after the first session, we refund you in full. [Proposal]',
    },
    entrega: {
      pt: 'Recebe o download das skills por e-mail logo após o pagamento, e a ligação para marcar a primeira sessão.',
      en: 'You receive the skills download by email right after payment, plus a link to book the first session.',
    },
    requisitos: REQUISITOS_SKILL,
    ficheiros: ['codeforge-3000.zip', 'wie-x.zip', 'zabataina-3000.zip'],
    cor: 'azul',
    activo: false,
  },
  ...DIAGNOSTICOS,
];

/** Só o que está à venda. As skills estão desligadas (dez. 2026); as linhas na base ficam intactas. */
export const CATALOGO: readonly Produto[] = TODOS_PRODUTOS.filter((p) => p.activo !== false);

export function produto(id: string): Produto | undefined {
  return CATALOGO.find((p) => p.id === id);
}

/** «US$ 97» / «US$ 1 247» — espaço de milhar, sem cêntimos quando são zero. */
export function precoUsd(cents: number): string {
  const inteiro = Math.floor(cents / 100);
  const resto = cents % 100;
  const milhares = String(inteiro).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `US$ ${milhares}${resto ? `,${String(resto).padStart(2, '0')}` : ''}`;
}

/** Valor no formato que o PayPal exige: «97.00». */
export function valorPaypal(cents: number): string {
  return (cents / 100).toFixed(2);
}

export const CATEGORIAS: readonly { readonly id: 'todas' | TipoProduto; readonly nome: Texto }[] = [
  { id: 'todas', nome: { pt: 'Todas', en: 'All' } },
  { id: 'skill', nome: { pt: 'Skills', en: 'Skills' } },
  { id: 'pacote', nome: { pt: 'Pacotes', en: 'Bundles' } },
  { id: 'servico', nome: { pt: 'Serviços', en: 'Services' } },
];
