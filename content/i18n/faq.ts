import type { Texto } from '@/content/types';

/**
 * Página `/faq` (e `/en/faq`): as perguntas frequentes do Website Final 2026,
 * §22. O português é o texto de `FAQ_2026` em `content/site.ts`, sem alterações.
 */
export const FAQ = {
  metaTitulo: {
    pt: 'Perguntas frequentes: diagnóstico e suporte',
    en: 'Frequently asked questions: diagnostic and support',
  },
  metaDescricao: {
    pt: 'Avaliação inicial, diagnóstico, sistemas existentes, preço fechado, propriedade do código, suporte, resultados, dados pessoais e projetos internacionais.',
    en: 'Initial assessment, diagnostic, existing systems, fixed pricing, code ownership, support, results, personal data and international projects.',
  },
  inicio: { pt: 'Início', en: 'Home' },
  trilho: { pt: 'Perguntas frequentes', en: 'Frequently asked questions' },
  eyebrow: { pt: 'Perguntas frequentes', en: 'Frequently asked questions' },
  titulo: { pt: 'O que nos perguntam antes de avançar.', en: 'What clients ask us before moving forward.' },
  lead: {
    pt: 'Respostas diretas às objeções mais comuns — incluindo as que dizem o que não fazemos.',
    en: 'Straight answers to the most common objections — including the ones about what we do not do.',
  },
  items: [
    {
      q: { pt: 'A avaliação inicial é gratuita?', en: 'Is the initial assessment free?' },
      a: {
        pt: 'Pode existir uma avaliação limitada para determinar elegibilidade. Trabalho que envolva entrevistas, mapeamento, análise, arquitetura ou recomendação executiva deve ser contratado.',
        en: 'A limited assessment may be offered to determine eligibility. Any work involving interviews, mapping, analysis, architecture or an executive recommendation must be contracted.',
      },
    },
    {
      q: { pt: 'O diagnóstico obriga a contratar a implementação?', en: 'Does the diagnostic commit me to contracting the implementation?' },
      a: {
        pt: 'Não. O cliente pode não avançar, executar internamente ou contratar outro fornecedor, conforme os termos acordados.',
        en: 'No. Subject to the agreed terms, the client may choose not to proceed, carry out the work in-house or hire another provider.',
      },
    },
    {
      q: { pt: 'Trabalham com sistemas existentes?', en: 'Do you work with existing systems?' },
      a: {
        pt: 'Sim, quando a integração é tecnicamente viável, segura e economicamente defensável.',
        en: 'Yes, when the integration is technically feasible, secure and economically justifiable.',
      },
    },
    {
      q: { pt: 'Fazem apenas software à medida?', en: 'Do you only build custom software?' },
      a: {
        pt: 'Não. A recomendação pode incluir configuração, integração, automação, produto existente, mudança de processo ou desenvolvimento próprio.',
        en: 'No. The recommendation may involve configuration, integration, automation, an off-the-shelf product, a process change or custom development.',
      },
    },
    {
      q: { pt: 'Conseguem apresentar preço fechado?', en: 'Can you offer a fixed price?' },
      a: {
        pt: 'Quando o escopo e as dependências são suficientemente conhecidos. Caso contrário, recomendamos discovery, piloto ou preço por fase.',
        en: 'When the scope and dependencies are sufficiently well understood. Otherwise, we recommend a discovery phase, a pilot or phase-based pricing.',
      },
    },
    {
      q: { pt: 'Quem é proprietário do código?', en: 'Who owns the code?' },
      a: {
        pt: 'Propriedade, licenças, componentes preexistentes e direitos de utilização são definidos contratualmente.',
        en: 'Ownership, licences, pre-existing components and usage rights are defined in the contract.',
      },
    },
    {
      q: { pt: 'Prestam suporte após o lançamento?', en: 'Do you provide support after launch?' },
      a: {
        pt: 'Pode ser contratada estabilização, suporte e evolução com âmbito e níveis de serviço definidos.',
        en: 'Stabilisation, support and ongoing development can be contracted, with a defined scope and service levels.',
      },
    },
    {
      q: { pt: 'Conseguem garantir resultados?', en: 'Can you guarantee results?' },
      a: {
        pt: 'Não garantimos resultados dependentes de adoção, procura, decisões do cliente ou fatores externos. Definimos métricas, responsabilidades e critérios.',
        en: 'We do not guarantee results that depend on adoption, demand, client decisions or external factors. We define metrics, responsibilities and criteria.',
      },
    },
    {
      q: { pt: 'Trabalham com dados pessoais?', en: 'Do you handle personal data?' },
      a: {
        pt: 'Sim, mediante definição de papéis, requisitos e controlos. A validação jurídica continua a pertencer às partes competentes.',
        en: 'Yes, once roles, requirements and controls have been defined. Legal validation remains the responsibility of the competent parties.',
      },
    },
    {
      q: { pt: 'Fazem projetos internacionais?', en: 'Do you take on international projects?' },
      a: {
        pt: 'Sim, sujeitos a avaliação de jurisdição, contratação, moeda, impostos, dados, suporte e capacidade.',
        en: 'Yes, subject to an assessment of jurisdiction, contracting, currency, taxes, data, support and capacity.',
      },
    },
  ] as readonly { q: Texto; a: Texto }[],
} as const;
