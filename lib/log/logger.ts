/**
 * Log estruturado com lista de permissões.
 *
 * O que substitui: um `console.info('[lead]', { company, ... })` que despejava
 * o nome da empresa nos logs de runtime da plataforma. Empresa não é um dado
 * neutro — identifica o cliente e, num diagnóstico comercial, revela quem
 * está a avaliar o quê a quem tiver acesso aos logs.
 *
 * A defesa aqui é estrutural, não disciplinar: em vez de confiar em que
 * ninguém volte a escrever um campo sensível, só os campos declarados em
 * `SAFE_FIELDS` são serializados. Tudo o resto é descartado em silêncio, e o
 * próprio descarte fica contado em `dropped`, para que a omissão seja visível
 * em vez de passar despercebida.
 */

/**
 * Campos que podem ir para um log. Critério: não identificam pessoa nem
 * organização, e servem para diagnosticar. Acrescentar algo aqui é uma
 * decisão de privacidade, não de conveniência — daí a lista ser explícita.
 */
const SAFE_FIELDS = [
  'event',
  'correlationId',
  'outcome',
  'durationMs',
  'errorCode',
  'status',
  'country',
  // `pt` ou `en`: o idioma em que o formulário foi mostrado. Não identifica ninguém.
  'idioma',
  'sector',
  'companySize',
  'decisionTimeframe',
  'decisionRole',
  'tier',
  'score',
  'duplicate',
  'reason',
  'limit',
  'windowMs',
  'bytes',
  'entityType',
  'entityId',
  // News: `url` ou `texto`, e o nível de prioridade que o motor deu. Nunca o
  // URL nem o texto analisado — dizem o que alguém anda a ler.
  'modo',
  'prioridade',
  // Contagens de secções em falta e de itens recusados numa análise. Números.
  'faltas',
  'descartados',
  // Made In Mindset: contagens da corrida de lembretes. Nunca quem nem o quê.
  'pessoas',
  'enviados',
  'falhados',
  'saltados',
  // Agendamento: o nome do evento do Cal (`BOOKING_CREATED`…) e se a reunião
  // ficou ligada a uma oportunidade. Nunca participantes, nunca o ref.
  'evento',
  'ligada',
  // Importar inquérito de texto: o motor (`kimi`/`local`) e contagens. Nunca o
  // texto colado nem as perguntas.
  'motor',
  'caracteres',
  'perguntas',
  // Inquérito longo pedido em partes: quantas, e quantas caíram para o local.
  'partes',
  'partesLocal',
  // Cívico: quantas trocas anteriores seguiram com a pergunta, quantas fontes
  // a resposta citou e qual o padrão recusado (`email`/`numero`). Contagens e
  // um rótulo — nunca a pergunta nem a resposta.
  'trocas',
  'fontes',
  'dado',
  // O tema por palavras (`trabalho`, `familia`…), quantos nomes saíram da
  // pergunta antes de seguir, e quantos diplomas revogados a resposta citou.
  'tema',
  'nomes',
  'revogados',
  // Quantos artigos do nosso corpus seguiram com o pedido, e quantas citações,
  // números de artigo e contactos o conferidor retirou da resposta.
  'oficiais',
  'retirados',
  // Erro de servidor (instrumentation.ts): o digest que o ecrã mostra, a rota
  // como padrão (`/admin/inqueritos/[id]`), o tipo, o método, o nome e a
  // mensagem do erro (cortada) e o primeiro «ficheiro:linha» da stack.
  'digest',
  'rota',
  'tipoRota',
  'metodo',
  'erro',
  'mensagem',
  'origem',
] as const;

type SafeField = (typeof SAFE_FIELDS)[number];
const SAFE = new Set<string>(SAFE_FIELDS);

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export type LogFields = Partial<Record<SafeField, unknown>> & Record<string, unknown>;

/**
 * Valores que sobrevivem à serialização. Um objeto aninhado passaria a lista
 * de permissões ao nível de cima e levaria consigo o que estivesse lá dentro,
 * por isso só escalares entram.
 */
function scalar(value: unknown): string | number | boolean | null | undefined {
  if (value === null || value === undefined) return value;
  const t = typeof value;
  if (t === 'string' || t === 'number' || t === 'boolean') {
    return value as string | number | boolean;
  }
  return '[omitido: não escalar]';
}

function sanitize(fields: LogFields): { safe: Record<string, unknown>; dropped: number } {
  const safe: Record<string, unknown> = {};
  let dropped = 0;

  for (const [key, value] of Object.entries(fields)) {
    if (SAFE.has(key)) safe[key] = scalar(value);
    else dropped += 1;
  }

  return { safe, dropped };
}

function emit(level: LogLevel, event: string, fields: LogFields = {}): void {
  const { safe, dropped } = sanitize(fields);

  const line = {
    ts: new Date().toISOString(),
    level,
    env: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? 'unknown',
    service: 'web',
    event,
    ...safe,
    ...(dropped > 0 ? { droppedFields: dropped } : {}),
  };

  const serialized = JSON.stringify(line);

  // `console.error` para erros mantém a separação de streams que as
  // plataformas usam para alertar; o resto vai para stdout.
  if (level === 'error') console.error(serialized);
  else if (level === 'warn') console.warn(serialized);
  else console.log(serialized);
}

export const log = {
  debug: (event: string, fields?: LogFields) => emit('debug', event, fields),
  info: (event: string, fields?: LogFields) => emit('info', event, fields),
  warn: (event: string, fields?: LogFields) => emit('warn', event, fields),
  error: (event: string, fields?: LogFields) => emit('error', event, fields),
};

/** Exposto para o teste que prova que um campo não permitido não passa. */
export const __testing = { sanitize, SAFE_FIELDS };
