import type { Texto } from '@/content/types';

/**
 * Página `/projetos` (e `/en/projetos`): o hub da demonstração TerraBuild,
 * com dados fictícios. O subprojeto `fazenda-inteligente-001` só existe em
 * português.
 */
export const PROJETOS = {
  metaTitulo: {
    pt: 'Projetos: demonstração TerraBuild (dados fictícios)',
    en: 'Projects: TerraBuild demonstration (fictitious data)',
  },
  metaDescricao: {
    pt: 'Demonstração com dados fictícios: terreno em 2D e 3D, construção simulada, materiais e custos, cenários agrícolas e financiamento por marcos verificáveis.',
    en: 'A demonstration with fictitious data: land in 2D and 3D, simulated construction, materials and costs, farming scenarios and financing released against verifiable milestones.',
  },
  inicio: { pt: 'Início', en: 'Home' },
  trilho: { pt: 'Projetos', en: 'Projects' },
  selo: { pt: 'Demonstração · dados fictícios', en: 'Demonstration · fictitious data' },
  eyebrow: { pt: 'Da terra ao plano de capital', en: 'From land to capital plan' },
  titulo: { pt: 'Construa o futuro diretamente sobre o território', en: 'Build the future directly on the land' },
  lead: {
    pt: 'Explore projetos agrícolas em 3D, simule construções, consulte materiais, custos, impacto e necessidades de capital, e veja cada etapa desde o terreno até à operação — aqui com uma fazenda fictícia.',
    en: 'Explore agricultural projects in 3D, simulate construction, review materials, costs, impact and capital requirements, and follow every stage from bare land to operation — shown here with a fictitious farm.',
  },
  aviso: {
    pt: 'Não é um projeto aprovado, um orçamento, nem uma oferta de investimento ou de financiamento. O que escrever ou escolher nestas páginas não é guardado, enviado nem cobrado; só contamos, sem identificar ninguém, que partes da demonstração são usadas.',
    en: 'This is not an approved project, a quote, or an offer of investment or financing. Nothing you type or select on these pages is stored, sent or charged; we only count, anonymously, which parts of the demonstration are used.',
  },
  explorar3d: { pt: 'Explorar projeto em 3D', en: 'Explore the project in 3D' },
  simular: { pt: 'Simular construção', en: 'Simulate construction' },
  verCapital: { pt: 'Ver plano de capital', en: 'View the capital plan' },
  portfolioEyebrow: { pt: 'Portefólio de demonstração', en: 'Demonstration portfolio' },
  portfolioTitulo: {
    pt: 'Três projetos de exemplo, em estados diferentes — todos fictícios.',
    en: 'Three sample projects at different stages — all fictitious.',
  },
  portfolioLead: {
    pt: 'O mapa mostra a localização aproximada, por província. Só a Fazenda Inteligente 001 tem gémeo digital nesta demonstração.',
    en: 'The map shows the approximate location by province. Only Fazenda Inteligente 001 has a digital twin in this demonstration.',
  },
  comoEyebrow: { pt: 'Como funciona', en: 'How it works' },
  comoTitulo: {
    pt: 'Terra, arquitetura, agricultura, capital e execução num único gémeo digital.',
    en: 'Land, architecture, agriculture, capital and execution in a single digital twin.',
  },
  passos: [
    {
      n: '01',
      titulo: { pt: 'Terreno', en: 'Land' },
      texto: {
        pt: 'Limites, relevo, água, acessos e risco, num gémeo digital do território.',
        en: 'Boundaries, terrain, water, access and risk, in a digital twin of the site.',
      },
    },
    {
      n: '02',
      titulo: { pt: 'Projeto', en: 'Design' },
      texto: {
        pt: 'Construções implantadas no terreno, com quantidades, custos e interferências calculados.',
        en: 'Buildings placed on the site, with quantities, costs and clashes calculated.',
      },
    },
    {
      n: '03',
      titulo: { pt: 'Capital', en: 'Capital' },
      texto: {
        pt: 'Cenários de custo e componentes por financiar (simulados), cada um com orçamento e responsável.',
        en: 'Cost scenarios and components to be financed (simulated), each with its own budget and owner.',
      },
    },
    {
      n: '04',
      titulo: { pt: 'Execução verificável', en: 'Verifiable execution' },
      texto: {
        pt: 'Na simulação, o dinheiro de cada marco só se liberta depois de evidência georreferenciada e validação técnica.',
        en: 'In the simulation, funds for each milestone are released only after georeferenced evidence and technical validation.',
      },
    },
  ] as readonly { n: string; titulo: Texto; texto: Texto }[],
  nota: {
    pt: 'Uma plataforma real usaria mapas e dados geoespaciais licenciados, levantamento com drone, modelos BIM e uma instituição de pagamento autorizada. Esta demonstração gera tudo no navegador, com dados fictícios, para mostrar a experiência antes de existir um terreno.',
    en: 'A real platform would use licensed maps and geospatial data, drone surveys, BIM models and an authorised payment institution. This demonstration generates everything in the browser, with fictitious data, to show the experience before any land exists.',
  },
  ctaTitulo: {
    pt: 'Tem um processo real para melhorar? Comece pelo diagnóstico.',
    en: 'Have a real process to improve? Start with the diagnostic.',
  },
  ctaCorpo: {
    pt: 'A demonstração não guarda nada. No diagnóstico, descreve o processo que quer melhorar e a AGORAMOZ analisa o problema, a viabilidade e o próximo passo — com o seu consentimento.',
    en: 'The demonstration stores nothing. In the diagnostic, you describe the process you want to improve and AGORAMOZ assesses the problem, its feasibility and the next step — with your consent.',
  },
} as const;
