import type { Texto } from '@/content/types';

/**
 * Página `/como-trabalhamos` (e `/en/como-trabalhamos`). O processo, a redução
 * de risco e a prova vêm de `conteudoDoInicio`; aqui fica só o que é da página.
 * O português é, palavra por palavra, o que estava embutido na página.
 */
export const COMO_TRABALHAMOS = {
  metaTitulo: {
    pt: 'Como trabalhamos: fases, entregáveis e decisões',
    en: 'How we work: phases, deliverables and decisions',
  },
  metaDescricao: {
    pt: 'Enquadramento, diagnóstico, piloto, implementação, estabilização e evolução. O cliente aprova cada fase antes de assumir o compromisso da seguinte.',
    en: 'Framing, diagnostic, pilot, implementation, stabilisation and evolution. The client approves each phase before committing to the next.',
  },
  inicio: { pt: 'Início', en: 'Home' },
  trilho: { pt: 'Como trabalhamos', en: 'How we work' },
  fluxoAria: { pt: 'O sistema de crescimento e operação', en: 'The growth and operations system' },
  responsabilidades: {
    eyebrow: { pt: 'Responsabilidades do cliente', en: 'Client responsibilities' },
    titulo: {
      pt: 'Um sistema adoptado precisa de decisões dos dois lados.',
      en: 'A system that gets adopted needs decisions from both sides.',
    },
    pontos: [
      { pt: 'Nomear sponsor e owner operacional.', en: 'Appoint a sponsor and an operational owner.' },
      { pt: 'Disponibilizar utilizadores, dados e documentação autorizada.', en: 'Provide users, data and authorised documentation.' },
      { pt: 'Tomar decisões nos gates.', en: 'Make decisions at the gates.' },
      { pt: 'Validar requisitos, protótipos, testes e aceitação.', en: 'Validate requirements, prototypes, tests and acceptance.' },
      { pt: 'Preparar comunicação, formação e adoção.', en: 'Prepare communication, training and adoption.' },
    ] as readonly Texto[],
  },
  remate: {
    antes: { pt: 'O detalhe do que fica documentado em cada projeto está em', en: 'What gets documented in each project is set out in' },
    seguranca: { pt: 'segurança, privacidade e qualidade', en: 'security, privacy and quality' },
    meio: { pt: '; o que acontece depois do arranque, em', en: '; what happens after go-live, in' },
    estabilizacao: { pt: 'estabilização e evolução', en: 'stabilisation and evolution' },
  },
} as const;
