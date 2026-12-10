import type { Idioma } from '@/content/types';

/**
 * MATRIX-01 — Made In Mindset, página pública `/matrix` (pt) e `/en/matrix` (en).
 *
 * A página apresenta o produto em concepção e põe a funcionar a primeira peça
 * real do onboarding: a autoavaliação das dez dimensões (Etapa 3) e a escolha
 * de três prioridades (Etapa 4). Tudo o resto está descrito como plano, com a
 * fase em que entra — nada aparece como pronto sem o estar.
 *
 * Fonte: especificação «Made In Mindset» enviada pelo dono em 2026-12-10.
 */

type Bi = { readonly pt: string; readonly en: string };
const b = (pt: string, en: string): Bi => ({ pt, en });

export const COPIA_MATRIX = {
  metaTitulo: b('Made In Mindset: sistema operativo de vida com IA', 'Made In Mindset: an AI-powered life operating system'),
  metaDescricao: b(
    'Transformar sonhos em objetivos mensuráveis, objetivos em planos, planos em hábitos e tarefas, e tarefas em resultados verificáveis. Faça a autoavaliação de vida no navegador.',
    'Turn dreams into measurable goals, goals into plans, plans into habits and tasks, and tasks into verifiable results. Take the life self-assessment in your browser.',
  ),
  eyebrow: b('AI-Powered Life Operating System', 'AI-Powered Life Operating System'),
  estado: b('Em concepção · Fase 0', 'In design · Phase 0'),
  titulo: b('Made In Mindset', 'Made In Mindset'),
  slogan: b('Build the life you imagine.', 'Build the life you imagine.'),
  missao: b(
    'Ajudar pessoas a transformar sonhos em objetivos mensuráveis, objetivos em planos executáveis, planos em hábitos e tarefas, e tarefas em resultados verificáveis.',
    'Helping people turn dreams into measurable goals, goals into executable plans, plans into habits and tasks, and tasks into verifiable results.',
  ),
  publico: b(
    'Para jovens, estudantes, profissionais, empreendedores, casais, famílias e pessoas orientadas para objetivos, em qualquer país.',
    'For young people, students, professionals, entrepreneurs, couples, families and goal-driven people, in any country.',
  ),
  principioRotulo: b('Princípio fundamental', 'Core principle'),
  principio: b(
    'A aplicação não promete que todos os sonhos serão realizados. Aumenta a capacidade de planear, executar, aprender e adaptar.',
    'The app does not promise that every dream will come true. It increases your capacity to plan, execute, learn and adapt.',
  ),
  ctaAvaliar: b('Fazer a autoavaliação', 'Take the self-assessment'),
  ctaConta: b('Criar conta grátis', 'Create a free account'),
  ctaEntrar: b('Entrar', 'Sign in'),

  // Autoavaliação
  avaliacaoNumero: b('01', '01'),
  avaliacaoTitulo: b('Onde estás hoje, em dez dimensões.', 'Where you are today, in ten dimensions.'),
  avaliacaoLead: b(
    'A primeira peça do Life Discovery Engine já funciona. Classifica cada dimensão de 1 a 10 e escolhe as três que mais queres transformar.',
    'The first piece of the Life Discovery Engine already works. Rate each dimension from 1 to 10 and choose the three you most want to transform.',
  ),
  avaliacaoAviso: b(
    'É uma autoavaliação, não um diagnóstico clínico nem uma medida objetiva de sucesso. As respostas ficam só neste navegador: nada é enviado para servidores.',
    'This is a self-assessment, not a clinical diagnosis or an objective measure of success. Your answers stay in this browser only: nothing is sent to any server.',
  ),
} as const;

export interface Dimensao {
  readonly id: string;
  readonly nome: Bi;
  /** Primeira ação prática sugerida quando a dimensão é escolhida como prioridade. */
  readonly primeiraAccao: Bi;
}

/** Etapa 3 da especificação: as dez dimensões, pela ordem dada. */
export const DIMENSOES: readonly Dimensao[] = [
  {
    id: 'financas',
    nome: b('Saúde financeira', 'Financial health'),
    primeiraAccao: b(
      'Esta semana, regista todas as despesas durante 7 dias, sem as julgar. Vais precisar desta linha de base.',
      'This week, log every expense for 7 days without judging them. You will need this baseline.',
    ),
  },
  {
    id: 'intelecto',
    nome: b('Desenvolvimento intelectual', 'Intellectual development'),
    primeiraAccao: b(
      'Escolhe um livro ou tema e reserva 20 minutos por dia, à mesma hora, durante uma semana.',
      'Pick one book or topic and set aside 20 minutes a day, at the same time, for one week.',
    ),
  },
  {
    id: 'carreira',
    nome: b('Carreira', 'Career'),
    primeiraAccao: b(
      'Escreve numa frase o próximo passo de carreira que queres dar em 12 meses e uma competência que te falta para ele.',
      'Write in one sentence the next career step you want in 12 months and one skill you lack for it.',
    ),
  },
  {
    id: 'educacao',
    nome: b('Educação', 'Education'),
    primeiraAccao: b(
      'Identifica a formação que procuras, os requisitos de entrada e a data da próxima candidatura.',
      'Identify the qualification you want, its entry requirements and the next application deadline.',
    ),
  },
  {
    id: 'relacoes',
    nome: b('Relacionamentos', 'Relationships'),
    primeiraAccao: b(
      'Escolhe duas pessoas importantes e marca um momento com cada uma nos próximos 14 dias.',
      'Choose two important people and schedule time with each in the next 14 days.',
    ),
  },
  {
    id: 'espiritualidade',
    nome: b('Espiritualidade', 'Spirituality'),
    primeiraAccao: b(
      'Define uma prática pequena e tua (oração, leitura ou reflexão) e o momento do dia em que a fazes.',
      'Define one small practice of your own (prayer, reading or reflection) and the time of day you do it.',
    ),
  },
  {
    id: 'disciplina',
    nome: b('Disciplina', 'Discipline'),
    primeiraAccao: b(
      'Escolhe um único compromisso diário tão pequeno que não possas falhar, e cumpre-o durante 7 dias.',
      'Pick a single daily commitment so small you cannot miss it, and keep it for 7 days.',
    ),
  },
  {
    id: 'tempo',
    nome: b('Gestão de tempo', 'Time management'),
    primeiraAccao: b(
      'Regista onde vai o teu tempo durante dois dias úteis, em blocos de 30 minutos.',
      'Log where your time goes for two working days, in 30-minute blocks.',
    ),
  },
  {
    id: 'saude',
    nome: b('Saúde e bem-estar', 'Health and wellbeing'),
    primeiraAccao: b(
      'Define a hora a que queres deitar-te e cumpre-a cinco noites esta semana.',
      'Set the time you want to go to bed and keep it five nights this week.',
    ),
  },
  {
    id: 'satisfacao',
    nome: b('Satisfação pessoal', 'Personal satisfaction'),
    primeiraAccao: b(
      'Escreve três coisas que já correm bem e uma que queres mudar primeiro.',
      'Write three things that already go well and one you want to change first.',
    ),
  },
];

export const TEXTO_AVALIACAO = {
  escala: b('de 1 a 10', 'from 1 to 10'),
  prioridade: b('Prioridade', 'Priority'),
  marcarPrioridade: b('Marcar como prioridade', 'Mark as priority'),
  tirarPrioridade: b('Tirar das prioridades', 'Remove from priorities'),
  limite: b('Já escolheste três. Tira uma para escolher outra.', 'You already chose three. Remove one to pick another.'),
  media: b('Média das dez dimensões', 'Average across ten dimensions'),
  maisBaixas: b('As três mais baixas', 'Your three lowest'),
  prioridadesTitulo: b('As tuas três prioridades', 'Your three priorities'),
  prioridadesVazio: b(
    'Escolhe até três dimensões para transformar primeiro. O sistema evita tentar mudar tudo ao mesmo tempo.',
    'Choose up to three dimensions to transform first. The system avoids trying to change everything at once.',
  ),
  distancia: b('Distância até 10', 'Distance to 10'),
  primeiraAccao: b('Primeira ação desta semana', 'First action this week'),
  guardado: b('Guardado neste navegador.', 'Saved in this browser.'),
  recomecar: b('Apagar e recomeçar', 'Clear and start over'),
  copiar: b('Copiar o resumo', 'Copy the summary'),
  copiado: b('Resumo copiado.', 'Summary copied.'),
  semCopia: b('Não foi possível copiar. Selecione o texto à mão.', 'Could not copy. Select the text manually.'),
  resumoCabecalho: b('Made In Mindset · Autoavaliação', 'Made In Mindset · Self-assessment'),
} as const;

/** Visão: o que cada utilizador poderá fazer, pela ordem da especificação. */
export const VISAO: readonly Bi[] = [
  b('Definir a vida que pretende construir.', 'Define the life they want to build.'),
  b('Conhecer a sua situação atual.', 'Know their current situation.'),
  b('Identificar a distância entre a realidade e os objetivos.', 'Identify the gap between reality and their goals.'),
  b('Receber planos personalizados.', 'Receive personalised plans.'),
  b('Desenvolver conhecimentos e competências.', 'Develop knowledge and skills.'),
  b('Administrar dinheiro e património.', 'Manage money and assets.'),
  b('Melhorar a disciplina e a concentração.', 'Improve discipline and focus.'),
  b('Cultivar relações significativas.', 'Nurture meaningful relationships.'),
  b('Desenvolver a espiritualidade.', 'Develop their spirituality.'),
  b('Executar tarefas diariamente.', 'Execute tasks every day.'),
  b('Acompanhar a evolução.', 'Track their progress.'),
  b('Rever estratégias quando os resultados não aparecem.', 'Revise strategies when results do not appear.'),
];

export const TEXTO_VISAO = {
  numero: b('02', '02'),
  titulo: b('Um sistema, não seis aplicações.', 'One system, not six apps.'),
  lead: b(
    'O produto é o motor que transforma objetivos em execução. Os módulos existem para o fortalecer.',
    'The product is the engine that turns goals into execution. The modules exist to strengthen it.',
  ),
  exemploRotulo: b('Exemplo', 'Example'),
  exemplo: b(
    '«Quero comprar uma casa, aprender inglês, criar uma empresa, melhorar as minhas finanças, fortalecer a minha espiritualidade e ter mais disciplina.»',
    '"I want to buy a house, learn English, start a company, improve my finances, strengthen my spirituality and be more disciplined."',
  ),
  motorTitulo: b('O que o motor faz com isso', 'What the engine does with it'),
} as const;

export const MOTOR: readonly Bi[] = [
  b('Compreende os objetivos.', 'Understands the goals.'),
  b('Avalia a situação atual.', 'Assesses the current situation.'),
  b('Identifica conflitos entre prioridades.', 'Identifies conflicts between priorities.'),
  b('Organiza um plano realista.', 'Organises a realistic plan.'),
  b('Distribui tarefas pelo calendário.', 'Spreads tasks across the calendar.'),
  b('Ajuda a estudar.', 'Helps you study.'),
  b('Acompanha hábitos.', 'Tracks habits.'),
  b('Monitoriza indicadores financeiros.', 'Monitors financial indicators.'),
  b('Envia lembretes relevantes.', 'Sends relevant reminders.'),
  b('Revê resultados e adapta o plano.', 'Reviews results and adapts the plan.'),
];

export interface Modulo {
  readonly nome: string;
  readonly area: Bi;
  readonly descricao: Bi;
  readonly fase: number;
}

export const TEXTO_MODULOS = {
  numero: b('03', '03'),
  titulo: b('Cinco áreas, doze módulos.', 'Five areas, twelve modules.'),
  lead: b(
    'Today, Dreams, Wealth, Growth e More. Cada módulo indica a fase em que entra. A Fase 1 começa por objetivos, tarefas e hábitos.',
    'Today, Dreams, Wealth, Growth and More. Each module shows the phase it ships in. Phase 1 starts with goals, tasks and habits.',
  ),
  fase: b('Fase', 'Phase'),
} as const;

export const MODULOS: readonly Modulo[] = [
  {
    nome: 'My Life Command Center',
    area: b('Today', 'Today'),
    descricao: b(
      'Missão do dia com três prioridades, próxima sessão de foco, progresso e mensagem contextual do AI Coach.',
      "Today's mission with three priorities, next focus session, progress and a contextual AI Coach message.",
    ),
    fase: 1,
  },
  {
    nome: 'Life Discovery Engine',
    area: b('Today', 'Today'),
    descricao: b(
      'Onboarding em nove etapas, da identidade e visão de vida até ao Life Blueprint revisto pelo utilizador antes de ser ativado.',
      'Nine-step onboarding, from identity and life vision to a Life Blueprint the user reviews before activating it.',
    ),
    fase: 1,
  },
  {
    nome: 'Dream Engine',
    area: b('Dreams', 'Dreams'),
    descricao: b(
      'Sonhos de património, experiências, carreira, intelecto, estudos e vida pessoal, com análise de viabilidade e roteiro por fases.',
      'Dreams for assets, experiences, career, intellect, studies and personal life, with a feasibility check and a phased roadmap.',
    ),
    fase: 1,
  },
  {
    nome: 'Habit Transformation',
    area: b('Growth', 'Growth'),
    descricao: b(
      'Hábitos com gatilho, frequência e recompensa saudável. Quando há falha, ajusta a dificuldade sem mensagens de culpa.',
      'Habits with trigger, frequency and a healthy reward. After a miss, it adjusts difficulty without guilt messages.',
    ),
    fase: 1,
  },
  {
    nome: 'Wealth Intelligence',
    area: b('Wealth', 'Wealth'),
    descricao: b(
      'Contas, receitas, despesas, orçamentos, ativos, passivos e património líquido, calculados só com valores reais ou declarados.',
      'Accounts, income, expenses, budgets, assets, liabilities and net worth, calculated only from real or declared values.',
    ),
    fase: 2,
  },
  {
    nome: 'AI Learning University',
    area: b('Growth', 'Growth'),
    descricao: b(
      'Percursos de estudo, idiomas, flashcards com revisão espaçada e análise de livros por capítulo, com referência à página original.',
      'Study paths, languages, spaced-repetition flashcards and chapter-by-chapter book analysis, citing the original page.',
    ),
    fase: 3,
  },
  {
    nome: 'Spirituality Engine',
    area: b('More', 'More'),
    descricao: b(
      'Opcional e configurado por cada pessoa: Islão, Cristianismo, outras tradições ou reflexão não religiosa. Nunca presume religião.',
      'Optional and set by each person: Islam, Christianity, other traditions or non-religious reflection. Never assumes a religion.',
    ),
    fase: 4,
  },
  {
    nome: 'Life Partner',
    area: b('More', 'More'),
    descricao: b(
      'Objetivos partilhados entre duas pessoas, com permissões de cada lado. Saldos, localização e reflexões nunca se partilham sozinhos.',
      'Shared goals between two people, with permissions on each side. Balances, location and reflections are never shared automatically.',
    ),
    fase: 4,
  },
  {
    nome: 'Focus & Discipline',
    area: b('More', 'More'),
    descricao: b(
      'Sessões de trabalho, estudo, leitura, oração e criatividade, com relatório de interrupções e pausas programadas.',
      'Work, study, reading, prayer and creative sessions, with an interruption report and scheduled breaks.',
    ),
    fase: 1,
  },
  {
    nome: 'Brainstorm Studio',
    area: b('More', 'More'),
    descricao: b(
      'Mapas mentais, árvores de decisão e laboratório de cenários. Um nó pode tornar-se tarefa ligada a um objetivo.',
      'Mind maps, decision trees and a scenario lab. A node can become a task linked to a goal.',
    ),
    fase: 5,
  },
  {
    nome: 'Global Wealth Explorer',
    area: b('Wealth', 'Wealth'),
    descricao: b(
      'Compara o património declarado com estimativas públicas, com fonte e data. Não inventa posições num ranking mundial.',
      'Compares declared net worth with public estimates, with source and date. It never invents a global ranking position.',
    ),
    fase: 5,
  },
  {
    nome: 'MINDSET AI',
    area: b('More', 'More'),
    descricao: b(
      'Coach em seis modos (estratégia, execução, finanças, estudo, reflexão, responsabilidade). Cria tarefas só com autorização.',
      'A coach with six modes (strategy, execution, finance, learning, reflection, accountability). Creates tasks only with permission.',
    ),
    fase: 5,
  },
];

export const TEXTO_SEMANA = {
  numero: b('04', '04'),
  titulo: b('Um tema para cada dia.', 'A theme for every day.'),
  lead: b(
    'O calendário semanal de reflexão. Cada mensagem traz uma ação prática opcional.',
    'The weekly reflection calendar. Each message comes with an optional practical action.',
  ),
  hoje: b('Hoje', 'Today'),
} as const;

/** Domingo = 0, como `Date.getDay()`. */
export const SEMANA: readonly { readonly dia: Bi; readonly tema: Bi; readonly mensagem: Bi }[] = [
  {
    dia: b('Domingo', 'Sunday'),
    tema: b('Reflexão e planeamento', 'Reflection and planning'),
    mensagem: b(
      'Reflete sobre a semana, aprende com os desvios e prepara o próximo passo.',
      "Reflect on the week, learn from what went off course and prepare the next step.",
    ),
  },
  {
    dia: b('Segunda-feira', 'Monday'),
    tema: b('Disciplina', 'Discipline'),
    mensagem: b(
      'A disciplina começa quando decides cumprir aquilo que prometeste a ti próprio.',
      'Discipline begins when you decide to keep the promises you made to yourself.',
    ),
  },
  {
    dia: b('Terça-feira', 'Tuesday'),
    tema: b('Coragem', 'Courage'),
    mensagem: b(
      'Não precisas de eliminar o medo para avançar. Precisas de escolher uma ação possível apesar dele.',
      'You do not need to remove fear to move forward. You need to choose one possible action despite it.',
    ),
  },
  {
    dia: b('Quarta-feira', 'Wednesday'),
    tema: b('Conhecimento', 'Knowledge'),
    mensagem: b(
      'Cada competência que desenvolves aumenta as possibilidades que podes construir.',
      'Every skill you develop widens what you can build.',
    ),
  },
  {
    dia: b('Quinta-feira', 'Thursday'),
    tema: b('Consistência', 'Consistency'),
    mensagem: b(
      'O progresso sustentável nasce de pequenas ações repetidas com intenção.',
      'Sustainable progress comes from small actions repeated with intention.',
    ),
  },
  {
    dia: b('Sexta-feira', 'Friday'),
    tema: b('Gratidão', 'Gratitude'),
    mensagem: b(
      'Reconhece o que conquistaste sem perder de vista aquilo que ainda desejas melhorar.',
      'Acknowledge what you have achieved without losing sight of what you still want to improve.',
    ),
  },
  {
    dia: b('Sábado', 'Saturday'),
    tema: b('Crescimento', 'Growth'),
    mensagem: b(
      'Usa parte do teu tempo para construir capacidades que continuarão contigo no futuro.',
      'Use part of your time to build abilities that will stay with you in the future.',
    ),
  },
];

export const TEXTO_FASES = {
  numero: b('05', '05'),
  titulo: b('Construído por fases, cada uma com critério de aceitação.', 'Built in phases, each with an acceptance criterion.'),
  lead: b(
    'Uma fase só fecha quando o critério está cumprido e testado. A interface pronta não conta como funcionalidade pronta.',
    'A phase only closes when its criterion is met and tested. A finished interface does not count as a finished feature.',
  ),
  criterio: b('Critério', 'Criterion'),
  agora: b('Em curso', 'In progress'),
} as const;

export const FASES: readonly { readonly nome: Bi; readonly entrega: Bi; readonly criterio: Bi }[] = [
  {
    nome: b('Discovery e arquitetura', 'Discovery and architecture'),
    entrega: b(
      'Personas, jornadas, requisitos, arquitetura, design system, modelo de dados, mapa de riscos e protótipo navegável. Esta página e a autoavaliação são o primeiro passo.',
      'Personas, journeys, requirements, architecture, design system, data model, risk map and a clickable prototype. This page and the self-assessment are the first step.',
    ),
    criterio: b('Fluxos críticos validados com utilizadores representativos.', 'Critical flows validated with representative users.'),
  },
  {
    nome: b('Life Operating System MVP', 'Life Operating System MVP'),
    entrega: b(
      'Autenticação, onboarding, dashboard, objetivos, tarefas, hábitos, calendário, notificações essenciais e revisão semanal.',
      'Authentication, onboarding, dashboard, goals, tasks, habits, calendar, essential notifications and weekly review.',
    ),
    criterio: b(
      'Criar um objetivo, transformá-lo em tarefas, executá-las e acompanhar o progresso.',
      'Create a goal, turn it into tasks, execute them and track progress.',
    ),
  },
  {
    nome: b('Wealth Foundation', 'Wealth Foundation'),
    entrega: b(
      'Contas manuais, receitas, despesas, orçamentos, ativos, passivos, património líquido e metas financeiras.',
      'Manual accounts, income, expenses, budgets, assets, liabilities, net worth and financial goals.',
    ),
    criterio: b('Cálculos financeiros consistentes e rastreáveis.', 'Consistent, traceable financial calculations.'),
  },
  {
    nome: b('Learning Intelligence', 'Learning Intelligence'),
    entrega: b(
      'Biblioteca, upload de documentos, análise por capítulos, planos de estudo, flashcards, avaliações e idiomas.',
      'Library, document upload, chapter analysis, study plans, flashcards, assessments and languages.',
    ),
    criterio: b('Importar material, estudar e demonstrar aprendizagem.', 'Import material, study it and demonstrate learning.'),
  },
  {
    nome: b('Espiritualidade e relações', 'Spirituality and relationships'),
    entrega: b(
      'Preferências espirituais, leitura religiosa, horários de oração, Life Partner e objetivos partilhados.',
      'Spiritual preferences, religious reading, prayer times, Life Partner and shared goals.',
    ),
    criterio: b(
      'Privacidade e permissões verificadas, com dados pessoais separados dos partilhados.',
      'Privacy and permissions verified, with personal data kept apart from shared data.',
    ),
  },
  {
    nome: b('Inteligência avançada', 'Advanced intelligence'),
    entrega: b(
      'Brain Mapping, simuladores, AI Coach avançado, Global Wealth Explorer, analytics e gamificação expandida.',
      'Brain Mapping, simulators, advanced AI Coach, Global Wealth Explorer, analytics and expanded gamification.',
    ),
    criterio: b('Recomendações explicáveis, fontes rastreáveis e funcionalidades testadas.', 'Explainable recommendations, traceable sources and tested features.'),
  },
  {
    nome: b('Expansão', 'Expansion'),
    entrega: b(
      'Mais línguas, integrações financeiras e de calendário autorizadas, mais modo offline, desempenho e escala.',
      'More languages, authorised financial and calendar integrations, more offline mode, performance and scale.',
    ),
    criterio: b('Cada integração validada antes de ser anunciada.', 'Each integration validated before it is announced.'),
  },
];

export const TEXTO_REGRAS = {
  numero: b('06', '06'),
  titulo: b('O que o Made In Mindset nunca faz.', 'What Made In Mindset never does.'),
} as const;

export const REGRAS: readonly Bi[] = [
  b('Inventar dados financeiros ou usar saldos fictícios como património real.', 'Invent financial data or treat fictitious balances as real wealth.'),
  b('Movimentar dinheiro sozinho. Operações financeiras exigem aprovação humana.', 'Move money on its own. Financial operations require human approval.'),
  b('Apresentar-se como terapeuta, consultor financeiro licenciado ou autoridade religiosa.', 'Present itself as a therapist, licensed financial adviser or religious authority.'),
  b('Transformar práticas religiosas numa competição pública.', 'Turn religious practice into a public competition.'),
  b('Dar superioridade a alguém por dinheiro, religião, produtividade ou notas.', 'Rank anyone above others for money, religion, productivity or grades.'),
  b('Partilhar automaticamente saldos, localização, fé ou reflexões pessoais.', 'Automatically share balances, location, faith or personal reflections.'),
  b('Usar pressão psicológica para vender subscrições.', 'Use psychological pressure to sell subscriptions.'),
  b('Declarar uma funcionalidade pronta só porque a interface existe.', 'Declare a feature ready just because its interface exists.'),
];

export const TEXTO_PLANOS = {
  numero: b('07', '07'),
  titulo: b('Quatro planos, preços por definir.', 'Four plans, pricing to be set.'),
  lead: b(
    'Os preços serão fixados depois de validar o mercado, os custos e a disposição a pagar. Não há pagamentos nesta fase.',
    'Prices will be set after validating the market, costs and willingness to pay. There are no payments at this stage.',
  ),
} as const;

export const PLANOS: readonly { readonly nome: string; readonly posicao: Bi }[] = [
  { nome: 'Free', posicao: b('Organização pessoal essencial.', 'Essential personal organisation.') },
  { nome: 'Pro', posicao: b('IA, aprendizagem e planeamento avançado.', 'AI, learning and advanced planning.') },
  { nome: 'Wealth', posicao: b('Análise financeira e patrimonial avançada.', 'Advanced financial and wealth analysis.') },
  { nome: 'Together', posicao: b('Objetivos e planeamento partilhados.', 'Shared goals and planning.') },
];

export const TEXTO_FECHO = {
  frase: b('Dream it. Design it. Execute it. Become it.', 'Dream it. Design it. Execute it. Become it.'),
  lead: b(
    'Quer acompanhar a construção ou testar os primeiros fluxos? Fale connosco.',
    'Want to follow the build or test the first flows? Get in touch.',
  ),
  contactar: b('Falar com a equipa', 'Talk to the team'),
} as const;

export const tx = (texto: Bi, idioma: Idioma): string => texto[idioma];
