import type { CountryCode, Texto } from '@/content/types';

/**
 * Página `/contactos` (e `/en/contactos`). O português é o texto que a página
 * já publicava; o inglês traduz-o sem acrescentar factos. Nome e posicionamento
 * de cada mercado: o português vem do registo, o inglês fica aqui.
 */
export const CONTACTOS = {
  metaTitulo: {
    pt: 'Contactos: fale connosco por email ou WhatsApp',
    en: 'Contact: reach us by email or WhatsApp',
  },
  metaDescricao: {
    pt: 'Fale com a AGORAMOZ sobre o processo que pretende melhorar. Respondemos com o problema, a viabilidade e o próximo passo recomendado.',
    en: 'Talk to AGORAMOZ about the process you want to improve. We reply with the problem, its feasibility and the recommended next step.',
  },
  inicio: { pt: 'Início', en: 'Home' },
  trilho: { pt: 'Contactos', en: 'Contact' },
  etiqueta: { pt: 'Contactos', en: 'Contact' },
  titulo: {
    pt: 'Descreva o processo. Respondemos com o próximo passo.',
    en: 'Describe the process. We reply with the next step.',
  },
  lead: {
    pt: 'O caminho mais rápido é o formulário de diagnóstico: recolhe o contexto de que precisamos para responder com substância em vez de pedir uma reunião para perceber o assunto.',
    en: 'The fastest route is the diagnostic form: it gathers the context we need to give you a substantive answer, rather than asking for a meeting just to understand the issue.',
  },
  cta: { pt: 'Avaliar um processo crítico', en: 'Assess a critical process' },
  canais: { pt: 'Canais diretos', en: 'Direct channels' },
  mercadosEtiqueta: { pt: 'Por mercado', en: 'By market' },
  mercadosTitulo: { pt: 'Onde operamos.', en: 'Where we operate.' },
  protecaoDados: { pt: 'Proteção de dados', en: 'Data protection' },
  linhaAgoramoz: { pt: '· linha AGORAMOZ', en: '· AGORAMOZ line' },
  solicitar: { pt: 'Solicitar diagnóstico para {pais}', en: 'Request a diagnostic for {pais}' },
} as const satisfies Record<string, Texto>;

/** O que muda por mercado na versão inglesa. */
export const MERCADOS_EN: Record<CountryCode & ('mz' | 'pt' | 'br'), { name: string; positioning: string; privacyRegime?: string }> = {
  mz: {
    name: 'Mozambique',
    positioning:
      'We do not automatically replace everything that already works. We assess what should be kept, integrated, automated or replaced — and the architecture takes into account connectivity, power, currency, suppliers, available talent and capacity for adoption.',
  },
  pt: {
    name: 'Portugal',
    privacyRegime: 'GDPR',
    positioning:
      'Less work between systems and more control over the process: information captured once, rules that route work, visible exceptions, accountable decisions and indicators produced by the operation itself.',
  },
  br: {
    name: 'Brazil',
    positioning:
      'A workflow built for volume, exceptions and improvement, connecting intake, qualification, distribution, execution, documents, integrations, indicators and support.',
  },
};
