import type { Idioma } from '@/content/types';
import type { Conselho } from './inteligencia';
import { CATEGORIAS_MOV_TXT } from './textos-riqueza';

/** MATRIX-51 — Textos da Fase 5 (coach, simulador, análise), pt e en. */
type Bi = { readonly pt: string; readonly en: string };
const b = (pt: string, en: string): Bi => ({ pt, en });

export const TI = {
  titulo: b('Coach', 'Coach'),
  lead: b(
    'Conselhos calculados a partir do que registou, cada um com a regra que o ativou e os números por trás. Não é um modelo de IA: são regras fixas que pode verificar.',
    'Advice calculated from what you logged, each with the rule that triggered it and the numbers behind it. It is not an AI model: they are fixed rules you can check.',
  ),
  conselhos: b('O que fazer a seguir', 'What to do next'),
  semConselhos: b(
    'Nenhuma regra disparou. Ou está tudo em dia, ou ainda há poucos registos: o coach só fala com dados.',
    'No rule fired. Either everything is on track, or there is little data yet: the coach only speaks from data.',
  ),
  porque: b('Porquê', 'Why'),
  regra: b('Regra', 'Rule'),
  agir: b('Ir agir', 'Take action'),
  niveis: { alto: b('Urgente', 'Urgent'), medio: b('Importante', 'Important'), baixo: b('Sugestão', 'Suggestion') },
  analise: b('Análise', 'Analytics'),
  analiseLead: b('As últimas 8 semanas e os últimos 6 meses, só com o que registou.', 'The last 8 weeks and the last 6 months, only from what you logged.'),
  tarefasSemana: b('Tarefas concluídas por semana', 'Tasks completed per week'),
  habitosSemana: b('Cumprimento dos hábitos por semana', 'Habit completion per week'),
  habitosNota: b('Contra a meta semanal dos hábitos ativos hoje.', "Against the weekly target of today's active habits."),
  estudoSemana: b('Minutos de estudo por semana', 'Study minutes per week'),
  fluxo: b('Receitas e despesas por mês', 'Income and expenses per month'),
  receitas: b('Receitas', 'Income'),
  despesas: b('Despesas', 'Expenses'),
  semDinheiro: b('Sem movimentos registados.', 'No transactions logged.'),
  semHabitos: b('Sem hábitos ativos.', 'No active habits.'),
  simulador: b('Simulador de poupança', 'Savings simulator'),
  simuladorLead: b(
    'Juros compostos mensais, depósito no fim de cada mês. É uma conta, não uma promessa: a taxa real varia e a inflação não está incluída.',
    'Monthly compound interest, deposit at the end of each month. It is arithmetic, not a promise: real rates vary and inflation is not included.',
  ),
  inicial: b('Valor inicial', 'Starting amount'),
  mensal: b('Depósito mensal', 'Monthly deposit'),
  taxa: b('Taxa anual (%)', 'Annual rate (%)'),
  anos: b('Anos', 'Years'),
  alvo: b('Meta (opcional)', 'Target (optional)'),
  moeda: b('Moeda', 'Currency'),
  calcular: b('Calcular', 'Calculate'),
  invalido: b('Verifique os valores: positivos, taxa até 50 % e até 50 anos.', 'Check the values: positive amounts, rate up to 50% and up to 50 years.'),
  final: b('Saldo no fim', 'Final balance'),
  depositado: b('Total depositado', 'Total deposited'),
  juros: b('Juros ganhos', 'Interest earned'),
  chega: b('Chega à meta em', 'Reaches the target in'),
  nuncaChega: b('Com estes valores não chega à meta em 100 anos.', 'With these values it does not reach the target within 100 years.'),
  meses: b('meses', 'months'),
  ano: b('Ano', 'Year'),
  preencherMeta: b('Usar a minha meta', 'Use my goal'),
} as const;

const AREA: Record<string, Bi> = {
  hoje: b('Hoje', 'Today'),
  objetivos: b('Objetivos', 'Goals'),
  habitos: b('Hábitos', 'Habits'),
  dinheiro: b('Dinheiro', 'Money'),
  aprender: b('Aprender', 'Learn'),
  revisao: b('Revisão semanal', 'Weekly review'),
};
export const areaTxt = (a: string, i: Idioma) => (AREA[a] ?? AREA.hoje!)[i];

/**
 * O texto de cada regra: o conselho e a explicação com os números.
 * `dinheiro` formata cêntimos na moeda (vem da página).
 */
export function textoConselho(c: Conselho, i: Idioma, dinheiro: (cent: number, moeda: string) => string): { titulo: string; porque: string } {
  const v = c.v;
  const en = i === 'en';
  const cat = CATEGORIAS_MOV_TXT[String(v.categoria)]?.[i] ?? String(v.categoria);
  switch (c.regra) {
    case 'R01':
      return en
        ? { titulo: 'Shrink today’s mission', porque: `${v.atrasadas} tasks are past their date. Reschedule or drop some before adding new ones.` }
        : { titulo: 'Reduza a missão de hoje', porque: `${v.atrasadas} tarefas já passaram da data. Remarque ou largue algumas antes de criar novas.` };
    case 'R02':
      return en
        ? { titulo: `Give “${v.titulo}” a next step`, porque: 'The goal is active but has no open task. A goal without a next action does not move.' }
        : { titulo: `Dê um próximo passo a «${v.titulo}»`, porque: 'O objetivo está ativo mas não tem nenhuma tarefa por fazer. Sem próxima ação, um objetivo não anda.' };
    case 'R03': {
      const f = Number(v.faltam);
      return en
        ? { titulo: `Decide on “${v.titulo}”`, porque: f < 0 ? `The target date passed ${-f} days ago. Finish it, move the date or cancel it.` : `The target date is in ${f} days. Check whether the criterion is still achievable.` }
        : { titulo: `Decida sobre «${v.titulo}»`, porque: f < 0 ? `A data alvo passou há ${-f} dias. Conclua, mude a data ou cancele.` : `A data alvo é daqui a ${f} dias. Confirme se o critério ainda é alcançável.` };
    }
    case 'R04':
      return en
        ? { titulo: `Make “${v.nome}” easier`, porque: `${v.feitos} of ${v.meta} in the last two full weeks (target ${v.vezes}× per week). Lower the target or change the trigger.` }
        : { titulo: `Facilite «${v.nome}»`, porque: `${v.feitos} de ${v.meta} nas duas últimas semanas completas (meta de ${v.vezes}× por semana). Baixe a meta ou mude o gatilho.` };
    case 'R05':
      return en
        ? { titulo: 'A budget was exceeded', porque: `“${cat}” is ${dinheiro(Number(v.excesso), String(v.moeda))} over the limit this month.` }
        : { titulo: 'Um orçamento passou do limite', porque: `«${cat}» está ${dinheiro(Number(v.excesso), String(v.moeda))} acima do limite este mês.` };
    case 'R06':
      return en
        ? { titulo: 'Spending more than you earn this month', porque: `Expenses exceed income by ${dinheiro(Number(v.defice), String(v.moeda))} in ${v.moeda}.` }
        : { titulo: 'Este mês gasta mais do que recebe', porque: `As despesas passam as receitas em ${dinheiro(Number(v.defice), String(v.moeda))} (${v.moeda}).` };
    case 'R07':
      return en
        ? { titulo: 'Clear the card queue', porque: `${v.cartoes} cards are due. Spaced repetition only works when reviews happen on time.` }
        : { titulo: 'Despache a fila de cartões', porque: `${v.cartoes} cartões estão à espera. A repetição espaçada só funciona com as revisões em dia.` };
    case 'R08':
      return en
        ? { titulo: 'Book one study session', porque: `${v.materiais} material(s) marked as studying, but no session in the last 7 days.` }
        : { titulo: 'Marque uma sessão de estudo', porque: `${v.materiais} material(is) a estudar, mas nenhuma sessão nos últimos 7 dias.` };
    case 'R09':
      return en
        ? { titulo: `Re-plan “${v.titulo}”`, porque: `The target date passed with ${v.falta} units left. Set a new date you can meet.` }
        : { titulo: `Replaneie «${v.titulo}»`, porque: `A data alvo passou e faltam ${v.falta} unidades. Escolha uma data que consiga cumprir.` };
    default:
      return en
        ? { titulo: 'Do last week’s review', porque: `There is no weekly review for the week of ${v.semana}. Ten minutes are enough.` }
        : { titulo: 'Faça a revisão da semana passada', porque: `Não há revisão da semana de ${v.semana}. Bastam dez minutos.` };
  }
}
