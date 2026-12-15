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

export const CATALOGO: readonly Produto[] = [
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
  },
];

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
