/** MATRIX-43 — Textos da Fase 3 (aprender), pt e en. */
type Bi = { readonly pt: string; readonly en: string };
const b = (pt: string, en: string): Bi => ({ pt, en });

export const TA = {
  titulo: b('Aprender', 'Learn'),
  lead: b(
    'A sua biblioteca, o tempo que dedica e cartões de memória com repetição espaçada. O progresso conta o que registou.',
    'Your library, the time you put in and flashcards with spaced repetition. Progress counts what you logged.',
  ),
  seguidos: b('dias seguidos a estudar', 'days in a row studying'),
  minutosSemana: b('minutos nos últimos 7 dias', 'minutes in the last 7 days'),
  cartoesHoje: b('cartões para rever hoje', 'cards to review today'),
  revisao: b('Revisão de hoje', "Today's review"),
  revisaoVazia: b('Nada para rever hoje. Volte amanhã ou crie cartões.', 'Nothing to review today. Come back tomorrow or create cards.'),
  mostrar: b('Mostrar a resposta', 'Show the answer'),
  errei: b('Errei', 'Wrong'),
  dificil: b('Difícil', 'Hard'),
  bem: b('Bem', 'Good'),
  facil: b('Fácil', 'Easy'),
  faltam: b('em fila', 'queued'),
  biblioteca: b('Biblioteca', 'Library'),
  bibliotecaVazia: b('Ainda sem materiais. Comece por um livro ou curso que já tem em mãos.', 'No materials yet. Start with a book or course you already have.'),
  novoMaterial: b('Novo material', 'New material'),
  tituloMaterial: b('Título', 'Title'),
  tipo: b('Tipo', 'Type'),
  fonte: b('Autor ou fonte (opcional)', 'Author or source (optional)'),
  url: b('Ligação https (opcional)', 'https link (optional)'),
  unidade: b('Medido em', 'Measured in'),
  total: b('Total', 'Total'),
  dataAlvo: b('Acabar até (opcional)', 'Finish by (optional)'),
  acrescentar: b('Acrescentar', 'Add'),
  ritmo: b('para acabar a tempo', 'to finish on time'),
  porDia: b('por dia', 'a day'),
  registar: b('Registar sessão de hoje', "Log today's session"),
  unidadesFeitas: b('Avancei', 'Progress'),
  minutos: b('Minutos', 'Minutes'),
  notaSessao: b('O que aprendi (opcional)', 'What I learned (optional)'),
  guardar: b('Guardar', 'Save'),
  estado: b('Estado', 'Status'),
  apagar: b('Apagar', 'Delete'),
  abrir: b('Abrir', 'Open'),
  cartoes: b('Cartões de memória', 'Flashcards'),
  novoCartao: b('Novo cartão', 'New card'),
  frente: b('Pergunta (frente)', 'Question (front)'),
  verso: b('Resposta (verso)', 'Answer (back)'),
  material: b('Material (opcional)', 'Material (optional)'),
  nenhum: b('Nenhum', 'None'),
  proxima: b('próxima revisão', 'next review'),
  todos: b('Todos os cartões', 'All cards'),
  metodo: b(
    'Repetição espaçada SM-2: cada resposta decide quando o cartão volta. Errar traz o cartão de volta amanhã.',
    'SM-2 spaced repetition: each answer decides when the card comes back. A wrong answer brings it back tomorrow.',
  ),
} as const;

export const TIPOS_MATERIAL_TXT: Record<string, Bi> = {
  livro: b('Livro', 'Book'),
  curso: b('Curso', 'Course'),
  artigo: b('Artigo', 'Article'),
  video: b('Vídeo', 'Video'),
  documento: b('Documento', 'Document'),
  idioma: b('Idioma', 'Language'),
  outro: b('Outro', 'Other'),
};
export const UNIDADES_TXT: Record<string, Bi> = {
  capitulos: b('capítulos', 'chapters'),
  paginas: b('páginas', 'pages'),
  licoes: b('lições', 'lessons'),
  minutos: b('minutos', 'minutes'),
};
export const ESTADOS_MATERIAL_TXT: Record<string, Bi> = {
  por_comecar: b('Por começar', 'Not started'),
  a_estudar: b('A estudar', 'Studying'),
  pausado: b('Em pausa', 'Paused'),
  concluido: b('Concluído', 'Done'),
};
