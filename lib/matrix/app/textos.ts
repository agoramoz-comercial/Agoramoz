import type { Idioma } from '@/content/types';

/**
 * MATRIX-11 — Textos das contas e do painel do Made In Mindset (pt e en).
 * As páginas da aplicação vivem num só caminho (/matrix/...): o idioma vem da
 * escolha guardada na conta ou do cookie `idioma` do site.
 */

type Bi = { readonly pt: string; readonly en: string };
const b = (pt: string, en: string): Bi => ({ pt, en });
export const tt = (x: Bi, idioma: Idioma): string => x[idioma];

export const CATEGORIAS = [
  ['financas', b('Finanças', 'Finances')],
  ['intelecto', b('Desenvolvimento intelectual', 'Intellectual development')],
  ['carreira', b('Carreira', 'Career')],
  ['educacao', b('Educação', 'Education')],
  ['relacoes', b('Relacionamentos', 'Relationships')],
  ['espiritualidade', b('Espiritualidade', 'Spirituality')],
  ['disciplina', b('Disciplina', 'Discipline')],
  ['tempo', b('Gestão de tempo', 'Time management')],
  ['saude', b('Saúde e bem-estar', 'Health and wellbeing')],
  ['satisfacao', b('Satisfação pessoal', 'Personal satisfaction')],
  ['outro', b('Outro', 'Other')],
] as const;
export type Categoria = (typeof CATEGORIAS)[number][0];
export const IDS_CATEGORIAS = CATEGORIAS.map(([id]) => id) as [Categoria, ...Categoria[]];

export const ESTADOS = [
  ['DRAFT', b('Rascunho', 'Draft')],
  ['ACTIVE', b('Ativo', 'Active')],
  ['PAUSED', b('Em pausa', 'Paused')],
  ['BLOCKED', b('Bloqueado', 'Blocked')],
  ['UNDER_REVIEW', b('Em revisão', 'Under review')],
  ['VERIFIED', b('Verificado', 'Verified')],
  ['CANCELLED', b('Cancelado', 'Cancelled')],
] as const;
export type Estado = (typeof ESTADOS)[number][0];
export const IDS_ESTADOS = ESTADOS.map(([id]) => id) as [Estado, ...Estado[]];

export const T = {
  marca: b('Made In Mindset', 'Made In Mindset'),
  emBreveTitulo: b('As contas abrem em breve.', 'Accounts open soon.'),
  emBreveTexto: b(
    'Estamos a preparar a primeira versão. Entretanto, a autoavaliação na página principal já funciona.',
    'We are preparing the first version. Meanwhile, the self-assessment on the main page already works.',
  ),
  voltarMatrix: b('Voltar ao Made In Mindset', 'Back to Made In Mindset'),

  // Entrar
  entrarTitulo: b('Entrar', 'Sign in'),
  email: b('E-mail', 'Email'),
  palavraPasse: b('Palavra-passe', 'Password'),
  entrar: b('Entrar', 'Sign in'),
  semConta: b('Ainda não tem conta?', "Don't have an account?"),
  criarConta: b('Criar conta', 'Create account'),
  esqueci: b('Esqueci-me da palavra-passe', 'I forgot my password'),

  // Criar conta
  criarTitulo: b('Criar a sua conta', 'Create your account'),
  criarLead: b(
    'Grátis. Os seus objetivos, tarefas e hábitos ficam privados: só a sua conta os vê.',
    'Free. Your goals, tasks and habits stay private: only your account can see them.',
  ),
  nome: b('Como gostaria de ser tratado', 'What should we call you'),
  pais: b('País de residência', 'Country of residence'),
  idiomaPreferido: b('Idioma preferido', 'Preferred language'),
  regraPalavraPasse: b('Pelo menos 10 caracteres.', 'At least 10 characters.'),
  termos: b(
    'Aceito os termos e a política de privacidade, e sei que esta é uma versão inicial.',
    'I accept the terms and privacy policy, and I understand this is an early version.',
  ),
  privacidade: b('Política de privacidade', 'Privacy policy'),
  jaTemConta: b('Já tem conta?', 'Already have an account?'),
  verifiqueEmail: b(
    'Se o e-mail puder ser usado, enviámos um link de confirmação. Abra-o para activar a conta (veja também o spam).',
    'If the email can be used, we sent a confirmation link. Open it to activate your account (check spam too).',
  ),

  // Confirmar
  confirmarTitulo: b('Confirmar o e-mail', 'Confirm your email'),
  confirmarTexto: b('Toque no botão para activar a conta e entrar.', 'Tap the button to activate your account and sign in.'),
  confirmar: b('Activar a conta', 'Activate account'),

  // Recuperar
  recuperarTitulo: b('Recuperar a palavra-passe', 'Reset your password'),
  recuperarTexto: b('Enviamos um link para definir uma palavra-passe nova.', "We'll send a link to set a new password."),
  enviarLink: b('Enviar o link', 'Send the link'),
  recuperarEnviado: b(
    'Se existir uma conta com esse e-mail, enviámos um link. É válido durante uma hora.',
    'If an account exists for that email, we sent a link. It is valid for one hour.',
  ),
  novaTitulo: b('Nova palavra-passe', 'New password'),
  novaGuardar: b('Guardar e entrar', 'Save and sign in'),

  // Erros (o mesmo texto para tudo o que não deve revelar se a conta existe)
  erros: {
    credenciais: b(
      'E-mail ou palavra-passe incorretos, ou e-mail ainda por confirmar.',
      'Wrong email or password, or email not yet confirmed.',
    ),
    tentativas: b('Demasiadas tentativas. Tente de novo daqui a 10 minutos.', 'Too many attempts. Try again in 10 minutes.'),
    dados: b('Verifique os campos assinalados.', 'Please check the highlighted fields.'),
    link: b('O link expirou ou já foi usado. Peça outro.', 'The link has expired or was already used. Request a new one.'),
    envio: b(
      'Não conseguimos enviar o e-mail agora. Tente de novo dentro de minutos.',
      'We could not send the email right now. Please try again in a few minutes.',
    ),
    sistema: b('Algo falhou do nosso lado. Tente de novo.', 'Something failed on our side. Please try again.'),
    limite: b('Chegou ao limite desta lista.', 'You reached the limit for this list.'),
    confirmacao: b('Escreva a palavra pedida para confirmar.', 'Type the requested word to confirm.'),
    codigo: b(
      'Código inválido, expirado ou já usado, ou uma das contas já tem parceiro.',
      'Invalid, expired or used code, or one of the accounts already has a partner.',
    ),
  },

  // Painel
  ola: b('Olá', 'Hello'),
  sair: b('Sair', 'Sign out'),
  exportar: b('Exportar os meus dados', 'Export my data'),
  missao: b('Missão de hoje', "Today's mission"),
  missaoVazia: b('Nada para hoje. Acrescente uma tarefa.', 'Nothing for today. Add a task.'),
  atrasada: b('atrasada', 'overdue'),
  semData: b('Sem data', 'No date'),
  novaTarefa: b('Nova tarefa', 'New task'),
  tituloTarefa: b('O que vai fazer', 'What will you do'),
  data: b('Data', 'Date'),
  objetivo: b('Objetivo', 'Goal'),
  nenhum: b('Nenhum', 'None'),
  acrescentar: b('Acrescentar', 'Add'),
  concluir: b('Concluir', 'Complete'),
  reabrir: b('Reabrir', 'Reopen'),
  apagar: b('Apagar', 'Delete'),
  feitasHoje: b('Feitas hoje', 'Done today'),
  proximas: b('Próximas', 'Upcoming'),

  progresso: b('O meu progresso', 'My progress'),
  objetivosActivos: b('Objetivos ativos', 'Active goals'),
  tarefasSemana: b('Tarefas feitas em 7 dias', 'Tasks done in 7 days'),
  habitosHoje: b('Hábitos de hoje', "Today's habits"),

  objetivos: b('Objetivos', 'Goals'),
  objetivosVazio: b(
    'Ainda sem objetivos. Comece por um só, com um critério que diga quando está cumprido.',
    'No goals yet. Start with one, with a criterion that says when it is done.',
  ),
  novoObjetivo: b('Novo objetivo', 'New goal'),
  tituloObjetivo: b('Objetivo', 'Goal'),
  categoria: b('Área', 'Area'),
  criterio: b('Como vai saber que está cumprido', 'How you will know it is done'),
  criterioAjuda: b(
    'Ex.: «Saldo da conta poupança de pelo menos 100 000 MZN».',
    'E.g. "Savings account balance of at least 100,000 MZN".',
  ),
  prioridade: b('Prioridade', 'Priority'),
  dataAlvo: b('Data pretendida', 'Target date'),
  estado: b('Estado', 'Status'),
  guardar: b('Guardar', 'Save'),
  tarefasConcluidas: b('tarefas concluídas', 'tasks completed'),
  verificadoAviso: b(
    'Marque «Verificado» só quando o critério estiver cumprido.',
    'Mark "Verified" only when the criterion is met.',
  ),
  apagarObjetivoAviso: b('As tarefas e hábitos ligados ficam, sem objetivo.', 'Linked tasks and habits stay, without a goal.'),

  habitos: b('Hábitos', 'Habits'),
  habitosVazio: b('Ainda sem hábitos. Escolha um pequeno o suficiente para não falhar.', 'No habits yet. Pick one small enough not to miss.'),
  novoHabito: b('Novo hábito', 'New habit'),
  nomeHabito: b('Hábito', 'Habit'),
  vezesSemana: b('Vezes por semana', 'Times per week'),
  gatilho: b('Gatilho (depois de…)', 'Trigger (after…)'),
  motivo: b('Porquê', 'Why'),
  estaSemana: b('nos últimos 7 dias', 'in the last 7 days'),
  arquivar: b('Arquivar', 'Archive'),
  recuperacao: b(
    'Falhou um dia? Retome no próximo. O histórico conta a consistência, não a perfeição.',
    'Missed a day? Pick it up next time. History counts consistency, not perfection.',
  ),

  // Descoberta (autoavaliação guardada na conta)
  descoberta: b('A sua descoberta', 'Your discovery'),
  descobertaLead: b(
    'Dê uma nota de 1 a 10 a cada área da sua vida, como está hoje, e escolha até três prioridades. Só a sua conta vê isto.',
    'Rate each area of your life from 1 to 10, as it is today, and pick up to three priorities. Only your account sees this.',
  ),
  descobertaImportada: b(
    'Trouxemos as notas que deu na página do Made In Mindset neste navegador. Reveja e guarde.',
    'We brought in the ratings you gave on the Made In Mindset page in this browser. Review and save.',
  ),
  semNota: b('—', '—'),
  nota: b('Nota', 'Rating'),
  prioridadeMarcar: b('Prioridade', 'Priority'),
  maxPrioridades: b('Até 3 prioridades, cada uma com nota.', 'Up to 3 priorities, each with a rating.'),
  guardarDescoberta: b('Guardar a descoberta', 'Save my discovery'),
  refazer: b('Refazer a avaliação', 'Redo the assessment'),
  avaliadoEm: b('Avaliado em', 'Assessed on'),
  prioridadesTitulo: b('As suas prioridades', 'Your priorities'),
  semPrioridades: b('Sem prioridades escolhidas. As áreas com nota mais baixa:', 'No priorities chosen. Your lowest-rated areas:'),
  primeiroPasso: b('Primeiro passo', 'First step'),
  porNaMissao: b('Pôr na missão de hoje', "Add to today's mission"),
  criarObjetivoArea: b('Criar objetivo nesta área', 'Create a goal in this area'),

  // Agenda
  semana: b('Próximos 7 dias', 'Next 7 days'),
  semanaVazia: b('Livre', 'Free'),
  maisTarde: b('Mais tarde', 'Later'),

  // Revisão semanal
  revisao: b('Revisão da semana', 'Weekly review'),
  revisaoLead: b(
    'Dez minutos, de preferência ao domingo. Os números vêm do que registou; as palavras são suas.',
    'Ten minutes, ideally on Sunday. The numbers come from what you logged; the words are yours.',
  ),
  semanaDe: b('Semana de', 'Week of'),
  tarefasFeitas: b('tarefas concluídas', 'tasks completed'),
  diasHabito: b('dias de hábito', 'habit days'),
  correuBem: b('O que correu bem', 'What went well'),
  travou: b('O que travou', 'What got in the way'),
  aprendi: b('O que aprendi', 'What I learned'),
  foco: b('Foco da próxima semana', "Next week's focus"),
  guardarRevisao: b('Guardar a revisão', 'Save the review'),
  revisaoGuardada: b('Revisão desta semana guardada. Pode editá-la até domingo.', "This week's review is saved. You can edit it until Sunday."),
  revisoesAnteriores: b('Revisões anteriores', 'Previous reviews'),

  // Lembretes
  lembretes: b('Lembretes por e-mail', 'Email reminders'),
  lembretesLead: b(
    'Desligados até os ligar. Cada e-mail traz um link para os desligar.',
    'Off until you turn them on. Every email has a link to turn them off.',
  ),
  lembreteDiario: b('Missão do dia, de manhã (só quando há tarefas ou hábitos)', "Today's mission, in the morning (only when there are tasks or habits)"),
  lembreteSemanal: b('Revisão da semana, ao domingo', 'Weekly review, on Sunday'),
  perfil: b('Perfil', 'Profile'),
  perfilLead: b('O idioma muda a aplicação e os e-mails. O fuso decide o que é «hoje».', 'Language changes the app and the emails. The time zone decides what "today" is.'),
  fuso: b('Fuso horário', 'Time zone'),
  perfilGuardado: b('Perfil guardado.', 'Profile saved.'),
  lembretesGuardados: b('Preferências de lembretes guardadas.', 'Reminder preferences saved.'),
  cancelarTitulo: b('Desligar o lembrete', 'Turn off the reminder'),
  cancelarTexto: b('Toque no botão para deixar de receber este lembrete.', 'Tap the button to stop getting this reminder.'),
  cancelarBotao: b('Desligar', 'Turn off'),
  cancelarFeito: b('Feito. Não volta a receber este lembrete.', 'Done. You will not get this reminder again.'),
  cancelarGerir: b('Gerir os lembretes no painel', 'Manage reminders in the dashboard'),

  conta: b('Conta', 'Account'),
  apagarConta: b('Apagar a conta e todos os dados', 'Delete my account and all data'),
  apagarContaTexto: b(
    'Apaga para sempre a conta, objetivos, tarefas e hábitos. Exporte antes se quiser guardar. Escreva APAGAR para confirmar.',
    'Permanently deletes your account, goals, tasks and habits. Export first if you want to keep them. Type DELETE to confirm.',
  ),
  palavraApagar: b('APAGAR', 'DELETE'),
  contaApagada: b('A conta e todos os dados foram apagados.', 'Your account and all data were deleted.'),
} as const;

/** Países mais prováveis primeiro; o resto é texto livre na lista. */
export const PAISES: readonly { codigo: string; nome: Bi }[] = [
  { codigo: 'MZ', nome: b('Moçambique', 'Mozambique') },
  { codigo: 'PT', nome: b('Portugal', 'Portugal') },
  { codigo: 'BR', nome: b('Brasil', 'Brazil') },
  { codigo: 'AO', nome: b('Angola', 'Angola') },
  { codigo: 'ZA', nome: b('África do Sul', 'South Africa') },
  { codigo: 'CV', nome: b('Cabo Verde', 'Cape Verde') },
  { codigo: 'GB', nome: b('Reino Unido', 'United Kingdom') },
  { codigo: 'US', nome: b('Estados Unidos', 'United States') },
  { codigo: 'OUTRO', nome: b('Outro', 'Other') },
];
