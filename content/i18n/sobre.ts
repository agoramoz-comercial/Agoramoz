import type { Texto } from '@/content/types';
import { SOBRE_2026 } from '@/content/site';

/**
 * Página `/sobre` (e `/en/sobre`). O português é o texto de sempre, lido de
 * `content/site.ts` onde já vivia; o inglês traduz o mesmo conteúdo, sem
 * acrescentar factos, clientes nem promessas.
 */
const PRINCIPIOS_EN: readonly { title: string; body: string }[] = [
  { title: 'Technology does not fix a poorly defined problem.', body: 'That is why the diagnostic comes before the proposal.' },
  { title: 'Not every process should be automated.', body: 'Without an owner, with unstable rules or weak data, automation multiplies the problem.' },
  { title: 'Not every company needs its own software.', body: 'Configuring, integrating or buying may be the right answer.' },
  { title: 'A prototype can prevent the wrong implementation.', body: 'We validate the experience in a real, limited context before we build.' },
  { title: 'Adoption is part of the system.', body: 'A system the team does not use has solved nothing.' },
  { title: 'Security and continuity are not added at the end.', body: 'Access, data, dependencies and incidents are part of the architecture.' },
  { title: 'Clients should understand and govern what they receive.', body: 'Documentation, training and clearly defined responsibilities.' },
  { title: 'Going live is the start of real use.', body: 'Stabilisation and evolution are contracted with a defined scope and service levels.' },
];

export const SOBRE = {
  metaTitulo: { pt: 'Quem somos: fundadores, princípios e método', en: 'Who we are: founders, principles and method' },
  metaDescricao: {
    pt: 'A AGORAMOZ liga estratégia operacional e implementação: processo, software, automação, integração, infraestrutura e IA, por fases controladas.',
    en: 'AGORAMOZ connects operational strategy with implementation: process, software, automation, integration, infrastructure and AI, in controlled phases.',
  },
  inicio: { pt: 'Início', en: 'Home' },
  trilho: { pt: 'Sobre', en: 'About' },
  etiqueta: { pt: 'Sobre', en: 'About' },
  titulo: {
    pt: SOBRE_2026.title,
    en: 'Technology after the problem. Accountability after go-live.',
  },
  lead: {
    pt: SOBRE_2026.lead,
    en: 'AGORAMOZ works where operational strategy meets technology implementation. We start from the business change that is needed and determine the right combination of process, software, automation, integration, infrastructure or artificial intelligence.',
  },
  fazemosTitulo: { pt: 'O que fazemos', en: 'What we do' },
  fazemos: {
    pt: 'Diagnóstico, arquitetura, desenvolvimento, integração, documentação, formação e suporte inicial. O cliente não precisa de saber programar nem de gerir ferramentas técnicas.',
    en: 'Diagnostic, architecture, development, integration, documentation, training and initial support. Clients do not need to know how to code or manage technical tools.',
  },
  naoFazemosTitulo: { pt: 'O que não fazemos', en: 'What we do not do' },
  naoFazemos: {
    pt: 'Não prometemos aumentos de vendas nem recomendamos tecnologia antes de compreender o processo, a segurança e o custo de operação.',
    en: 'We do not promise sales increases, and we do not recommend technology before we understand the process, the security and the cost of operation.',
  },
  prova: {
    pt: SOBRE_2026.prova,
    en: 'We do not publish results, clients, certifications, years of experience, geographic presence or partnerships without authorisation and verifiable evidence.',
  },
  objecoes: { pt: 'As objeções mais comuns estão nas', en: 'The most common objections are answered in the' },
  faq: { pt: 'perguntas frequentes', en: 'frequently asked questions' },
  operamosTitulo: { pt: 'Onde operamos', en: 'Where we operate' },
  operamos: {
    pt: 'Moçambique, Portugal e Brasil. O método é o mesmo; a linguagem, as prioridades e os requisitos legais de cada mercado não são.',
    en: 'Mozambique, Portugal and Brazil. The method is the same; the language, priorities and legal requirements of each market are not.',
  },
  principiosTitulo: { pt: SOBRE_2026.principiosTitulo, en: 'Principles' },
  principiosSubtitulo: { pt: 'O que orienta cada recomendação.', en: 'What guides every recommendation.' },
  comoMedimos: {
    pt: `Como medimos: ${SOBRE_2026.comoMedimos}`,
    en: 'How we measure: time, errors, capacity, visibility, usage, quality, revenue, cost, risk, satisfaction and continuity — depending on the project and the available baseline.',
  },
  principios: SOBRE_2026.principios.map((p, i) => ({
    title: { pt: p.title, en: PRINCIPIOS_EN[i]!.title },
    body: { pt: p.body, en: PRINCIPIOS_EN[i]!.body },
  })) as readonly { title: Texto; body: Texto }[],
} as const;
