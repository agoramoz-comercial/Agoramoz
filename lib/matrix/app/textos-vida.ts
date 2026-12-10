/** MATRIX-52 — Textos da Fase 4 (vida), pt e en. */
type Bi = { readonly pt: string; readonly en: string };
const b = (pt: string, en: string): Bi => ({ pt, en });

export const TV = {
  titulo: b('Vida', 'Life'),
  lead: b(
    'A sua vida interior fica só consigo. A parceria partilha apenas os objetivos que escolher.',
    'Your inner life stays with you. A partnership shares only the goals you choose.',
  ),
  espiritualidade: b('Espiritualidade', 'Spirituality'),
  espiritualidadeLead: b(
    'Privado: nunca partilhado, nunca comparado com ninguém. O Made In Mindset não é autoridade religiosa.',
    'Private: never shared, never compared with anyone. Made In Mindset is not a religious authority.',
  ),
  tradicao: b('Tradição (opcional)', 'Tradition (optional)'),
  semResposta: b('Prefiro não responder', 'Prefer not to answer'),
  horarios: b('Os meus horários de oração ou meditação', 'My prayer or meditation times'),
  horariosAjuda: b('Ex.: 05:30, 12:30, 21:00. Definidos por si.', 'E.g. 05:30, 12:30, 21:00. Set by you.'),
  planoLeitura: b('Plano de leitura (opcional)', 'Reading plan (optional)'),
  planoAjuda: b('Ex.: um capítulo de Provérbios por dia.', 'E.g. one chapter of Proverbs a day.'),
  guardar: b('Guardar', 'Save'),
  hoje: b('Hoje', 'Today'),
  diario: b('Diário', 'Journal'),
  registar: b('Registar', 'Log'),
  texto: b('Nota (opcional, privada)', 'Note (optional, private)'),
  diarioVazio: b('Ainda sem registos.', 'No entries yet.'),
  apagar: b('Apagar', 'Delete'),
  parceiro: b('Life Partner', 'Life Partner'),
  parceiroLead: b(
    'Uma pessoa de confiança vê os objetivos que marcar como partilhados e o progresso deles. Nada mais: nem dinheiro, nem fé, nem diário.',
    'A trusted person sees the goals you mark as shared and their progress. Nothing else: no money, no faith, no journal.',
  ),
  semParceiro: b('Sem parceria.', 'No partnership.'),
  criarConvite: b('Criar código de convite', 'Create invite code'),
  codigoGerado: b(
    'Entregue este código à pessoa (é válido 7 dias e só aparece agora):',
    'Give this code to the person (valid for 7 days and shown only now):',
  ),
  aceitar: b('Tenho um código', 'I have a code'),
  codigo: b('Código', 'Code'),
  entrar: b('Aceitar o convite', 'Accept invite'),
  pendente: b('Convite enviado, à espera de ser aceite.', 'Invite created, waiting to be accepted.'),
  parceriaCom: b('Em parceria com', 'Partnered with'),
  desde: b('desde', 'since'),
  terminar: b('Terminar a parceria', 'End partnership'),
  terminarAjuda: b('O acesso acaba logo para os dois.', 'Access ends at once for both of you.'),
  partilhadosDele: b('Objetivos partilhados pelo parceiro', 'Goals shared by your partner'),
  nenhumPartilhado: b('O parceiro ainda não partilhou objetivos.', 'Your partner has not shared goals yet.'),
  osMeus: b('Os meus objetivos', 'My goals'),
  partilhado: b('Partilhado', 'Shared'),
  naoPartilhado: b('Privado', 'Private'),
  partilhar: b('Partilhar', 'Share'),
  deixar: b('Deixar de partilhar', 'Stop sharing'),
  semObjetivos: b('Crie objetivos em «Hoje» para os poder partilhar.', 'Create goals in "Today" to be able to share them.'),
  tarefas: b('tarefas concluídas', 'tasks completed'),
} as const;

export const TRADICOES_TXT: Record<string, Bi> = {
  crista: b('Cristã', 'Christian'),
  islamica: b('Islâmica', 'Islamic'),
  judaica: b('Judaica', 'Jewish'),
  hindu: b('Hindu', 'Hindu'),
  budista: b('Budista', 'Buddhist'),
  tradicional: b('Tradicional africana', 'African traditional'),
  outra: b('Outra', 'Other'),
  nenhuma: b('Nenhuma', 'None'),
  reservado: b('Prefiro não dizer', 'Prefer not to say'),
};
export const TIPOS_DIARIO_TXT: Record<string, Bi> = {
  oracao: b('Oração', 'Prayer'),
  leitura: b('Leitura', 'Reading'),
  meditacao: b('Meditação', 'Meditation'),
  gratidao: b('Gratidão', 'Gratitude'),
  reflexao: b('Reflexão', 'Reflection'),
};
