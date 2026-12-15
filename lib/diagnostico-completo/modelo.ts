import { z } from 'zod';

/**
 * Diagnóstico Completo ZABATAINA — o guião da entrevista em videochamada.
 *
 * Fonte: módulo M03 da skill ZABATAINA 3000 (contrato de intenção D1, banco de
 * perguntas §004, base mínima viável §006 e sinais de alarme §009). A equipa
 * preenche durante a chamada; o relatório sai destas respostas e das fórmulas
 * de `lib/agentes/calculos.ts`, sem nada inventado: o que não foi respondido
 * aparece como lacuna.
 */

export type TipoCampo = 'texto' | 'longo' | 'numero' | 'percentagem' | 'escala' | 'escolha';

export interface Campo {
  readonly id: string;
  readonly rotulo: string;
  readonly tipo: TipoCampo;
  readonly ajuda?: string;
  readonly opcoes?: readonly string[];
  /** Faz parte da base mínima viável (M03 §006): conta para a confiança. */
  readonly base?: boolean;
}

export interface Seccao {
  readonly id: string;
  readonly titulo: string;
  readonly pergunta: string;
  readonly campos: readonly Campo[];
}

export const AREAS = [
  ['mercado', 'Mercado'],
  ['oferta', 'Oferta e preço'],
  ['vendas', 'Vendas'],
  ['marketing', 'Marketing'],
  ['operacoes', 'Operações'],
  ['financas', 'Finanças'],
  ['tecnologia', 'Tecnologia'],
  ['equipa', 'Equipa e liderança'],
] as const;

export const SECCOES: readonly Seccao[] = [
  {
    id: 'perfil',
    titulo: 'Contrato de intenção',
    pergunta: 'Quem é a empresa e o que quer conseguir?',
    campos: [
      { id: 'sector', rotulo: 'Sector e país/mercado', tipo: 'texto', base: true },
      { id: 'decisor', rotulo: 'Quem decide e quem controla o orçamento', tipo: 'texto' },
      { id: 'proposta', rotulo: 'O que vende e a quem (uma frase)', tipo: 'longo', base: true },
      {
        id: 'fase',
        rotulo: 'Fase da empresa',
        tipo: 'escolha',
        opcoes: ['Ideia', 'Arranque (sem receita estável)', 'Tracção', 'Crescimento', 'Maturidade'],
        base: true,
      },
      { id: 'objectivo', rotulo: 'Objectivo principal e o que é sucesso daqui a 180 dias', tipo: 'longo', base: true },
      { id: 'urgencia', rotulo: 'Urgência e restrições (caixa, tempo, legais, pessoais)', tipo: 'longo' },
      { id: 'moeda', rotulo: 'Moeda dos números', tipo: 'escolha', opcoes: ['MZN', 'USD', 'EUR', 'ZAR'] },
    ],
  },
  {
    id: 'financas',
    titulo: 'Base financeira',
    pergunta: 'A empresa ganha dinheiro, e quanto tempo aguenta?',
    campos: [
      { id: 'receitaMes', rotulo: 'Receita média mensal (últimos 12 meses)', tipo: 'numero', base: true },
      { id: 'margemBruta', rotulo: 'Margem bruta', tipo: 'percentagem', base: true },
      { id: 'fixosMes', rotulo: 'Custos fixos mensais', tipo: 'numero' },
      { id: 'resultadoAno', rotulo: 'Lucro ou prejuízo dos últimos 12 meses', tipo: 'numero' },
      { id: 'caixa', rotulo: 'Dinheiro em banco hoje', tipo: 'numero', base: true },
      { id: 'queimaMes', rotulo: 'Queima mensal líquida (0 se dá lucro)', tipo: 'numero' },
      { id: 'dividas', rotulo: 'Dívidas e obrigações com prazo', tipo: 'longo' },
      { id: 'impostosAtraso', rotulo: 'Há impostos, salários ou INSS em atraso?', tipo: 'escolha', opcoes: ['Não', 'Sim'] },
      { id: 'recorrente', rotulo: 'Receita recorrente (contratos, avenças), por mês', tipo: 'numero' },
    ],
  },
  {
    id: 'comercial',
    titulo: 'Motor comercial',
    pergunta: 'De onde vêm os clientes e quanto vale cada um?',
    campos: [
      { id: 'produtos', rotulo: 'Produtos/serviços, preços e peso na receita', tipo: 'longo' },
      { id: 'clientesActivos', rotulo: 'Clientes activos', tipo: 'numero', base: true },
      { id: 'maiorCliente', rotulo: 'Peso do maior cliente na receita', tipo: 'percentagem' },
      { id: 'ticket', rotulo: 'Valor médio por venda', tipo: 'numero', base: true },
      { id: 'leadsMes', rotulo: 'Contactos novos (leads) por mês', tipo: 'numero' },
      { id: 'canal', rotulo: 'Canal principal de aquisição', tipo: 'texto', base: true },
      { id: 'qualificacao', rotulo: 'Leads que viram oportunidade', tipo: 'percentagem' },
      { id: 'fecho', rotulo: 'Oportunidades que fecham', tipo: 'percentagem' },
      { id: 'cicloDias', rotulo: 'Ciclo de venda (dias)', tipo: 'numero' },
      { id: 'porqueCompram', rotulo: 'Porque compram (nas palavras do cliente) e porque se perdem negócios', tipo: 'longo' },
    ],
  },
  {
    id: 'operacoes',
    titulo: 'Operação e equipa',
    pergunta: 'Consegue entregar mais do que entrega hoje?',
    campos: [
      { id: 'capacidadeMes', rotulo: 'Capacidade máxima de entrega por mês (vendas/clientes)', tipo: 'numero', base: true },
      { id: 'utilizacao', rotulo: 'Utilização actual dessa capacidade', tipo: 'percentagem' },
      { id: 'pessoas', rotulo: 'Pessoas na equipa', tipo: 'numero' },
      { id: 'dependencias', rotulo: 'Dependências de pessoas-chave e processos manuais', tipo: 'longo' },
      { id: 'sistemas', rotulo: 'Sistemas em uso (facturação, CRM, loja, comunicação)', tipo: 'longo' },
      { id: 'licencas', rotulo: 'Licenças e obrigações regulatórias em dia?', tipo: 'escolha', opcoes: ['Sim', 'Não', 'Não se aplica'] },
    ],
  },
  {
    id: 'meta',
    titulo: 'Meta e viabilidade',
    pergunta: 'A meta cabe na capacidade da empresa?',
    campos: [
      { id: 'metaReceita', rotulo: 'Meta de receita adicional no horizonte', tipo: 'numero', base: true },
      { id: 'horizonteDias', rotulo: 'Horizonte (dias)', tipo: 'numero', ajuda: '90 ou 180' },
      { id: 'tentativas', rotulo: 'Tentativas anteriores de crescer e resultados', tipo: 'longo' },
    ],
  },
  {
    id: 'avaliacao',
    titulo: 'Avaliação das 8 áreas',
    pergunta: 'Onde está o gargalo?',
    campos: AREAS.map(([id, nome]) => ({ id: `nota_${id}`, rotulo: nome, tipo: 'escala' as const, ajuda: '1 = crítico · 5 = forte' })),
  },
  {
    id: 'decisoes',
    titulo: 'As 3 decisões e o plano de 90 dias',
    pergunta: 'O que fazer primeiro, quem faz e como se mede?',
    campos: [1, 2, 3].flatMap((n) => [
      { id: `decisao${n}`, rotulo: `Decisão ${n}`, tipo: 'longo' as const },
      { id: `responsavel${n}`, rotulo: `Responsável ${n}`, tipo: 'texto' as const },
      { id: `indicador${n}`, rotulo: `Indicador e meta ${n}`, tipo: 'texto' as const },
    ]),
  },
  {
    id: 'notas',
    titulo: 'Notas da chamada',
    pergunta: 'O que mais ficou dito?',
    campos: [
      { id: 'forcas', rotulo: 'Forças com evidência', tipo: 'longo' },
      { id: 'riscos', rotulo: 'Riscos principais', tipo: 'longo' },
      { id: 'notas', rotulo: 'Outras notas', tipo: 'longo' },
    ],
  },
];

export const CAMPOS: readonly Campo[] = SECCOES.flatMap((s) => s.campos);
const POR_ID = new Map(CAMPOS.map((c) => [c.id, c]));

export type Respostas = Readonly<Record<string, string>>;

/** Só campos conhecidos, texto aparado e com tecto: o que entra na base é isto. */
export function limparRespostas(bruto: Record<string, unknown>): Respostas {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(bruto)) {
    const c = POR_ID.get(k);
    if (!c || typeof v !== 'string') continue;
    const t = v.trim().slice(0, c.tipo === 'longo' ? 2000 : 200);
    if (!t) continue;
    if (c.tipo === 'escolha' && !c.opcoes?.includes(t)) continue;
    if (c.tipo === 'escala' && !/^[1-5]$/.test(t)) continue;
    if ((c.tipo === 'numero' || c.tipo === 'percentagem') && numero(t) === null) continue;
    out[k] = t;
  }
  return out;
}

export const respostasSchema = z.record(z.string(), z.string().max(2000));

/** «1 200 000», «1.200.000,50», «35%» → número; texto vazio ou lixo → null. */
export function numero(v: string | undefined): number | null {
  if (!v) return null;
  let s = v.replace(/[%\s]/g, '');
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/[.,](?=\d{3}(\D|$))/g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
