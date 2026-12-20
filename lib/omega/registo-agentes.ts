import { z } from 'zod';

/**
 * OMX-AG — Registo dos 36 agentes do OMEGA X (§5–§6). Fonte de verdade em
 * código; «Sincronizar agentes» escreve-o em `omega_agentes`.
 *
 * Regra NO FAKE AGENTS: um agente só é IMPLEMENTED quando tem execução real —
 * aqui, o contrato de um agente ZABATAINA existente (`agente_base`, AG-xx)
 * corrido pelo motor de IA. Os que dependem de uma integração que não existe
 * ficam BLOCKED; os restantes PENDING (contrato definido, sem execução).
 */

export const FERRAMENTAS = {
  motor_ia: 'Motor de IA (NVIDIA) com saída estruturada',
  memoria: 'Memória dos agentes (leitura)',
  crm_leitura: 'CRM: organizações, contactos, oportunidades (leitura)',
  propostas_leitura: 'Propostas (leitura)',
  facturacao_leitura: 'Facturação (leitura)',
  pedir_aprovacao: 'Pedir aprovação humana',
  linkedin: 'API do LinkedIn',
  whatsapp: 'WhatsApp Business Cloud API',
  n8n: 'Workflows n8n',
  auditoria_leitura: 'Registo de auditoria (leitura)',
} as const;
export type Ferramenta = keyof typeof FERRAMENTAS;

export type EstadoImpl = 'IMPLEMENTED' | 'TESTED' | 'VERIFIED' | 'BLOCKED' | 'PENDING';

export interface ContratoAgente {
  readonly agent_id: string;
  readonly agent_name: string;
  readonly agent_role: string;
  readonly agent_objective: string;
  readonly allowed_tools: readonly Ferramenta[];
  readonly prohibited_actions: readonly string[];
  readonly input_schema: object;
  readonly output_schema: object;
  readonly required_permissions: readonly string[];
  readonly approval_policy: string;
  readonly execution_timeout: number;
  readonly retry_policy: { readonly max: number; readonly backoff: 'exponencial'; readonly externas: 'nunca sem confirmar' };
  readonly memory_scope: readonly string[];
  readonly evaluation_criteria: readonly string[];
  readonly version: string;
}

export interface AgenteOmega {
  readonly id: string;
  readonly nome: string;
  readonly departamento: string;
  readonly objectivo: string;
  readonly agente_base: string | null;
  readonly estado_impl: EstadoImpl;
  readonly bloqueio?: string;
  readonly contrato: ContratoAgente;
}

export const VERSAO_REGISTO = '1.0.0';

/** A entrada e a saída comuns de uma execução (validadas com zod no orquestrador). */
export const entradaExecucaoSchema = z.object({
  objectivo: z.string().trim().min(5).max(2000),
  contexto: z.string().max(6000).default(''),
});
export const saidaExecucaoSchema = z.object({
  resumo: z.string().trim().min(5).max(2000),
  entregaveis: z.array(z.string().trim().min(2).max(800)).min(1).max(10),
  evidencia: z
    .array(
      z.object({
        afirmacao: z.string().trim().min(3).max(400),
        nivel: z.enum(['VERIFIED', 'ESTIMATE', 'ASSUMPTION', 'HYPOTHESIS', 'UNKNOWN']),
        fonte: z.string().trim().max(300).default(''),
      }),
    )
    .max(12)
    .default([]),
  accoes_externas: z
    .array(
      z.object({
        categoria: z.enum([
          'EXTERNAL_COMMUNICATION',
          'FINANCIAL_COMMITMENT',
          'LEGAL_COMMITMENT',
          'SENSITIVE_DATA_ACCESS',
          'CAMPAIGN_EXECUTION',
          'PRODUCTION_CHANGE',
          'DESTRUCTIVE_ACTION',
        ]),
        titulo: z.string().trim().min(3).max(200),
        detalhe: z.string().trim().max(1500).default(''),
      }),
    )
    .max(5)
    .default([]),
  riscos: z.array(z.string().trim().min(3).max(300)).max(6).default([]),
});
export type SaidaExecucao = z.infer<typeof saidaExecucaoSchema>;

const ENTRADA_JSON = z.toJSONSchema(entradaExecucaoSchema, { target: 'draft-7', io: 'input' });
export const SAIDA_JSON = z.toJSONSchema(saidaExecucaoSchema, { target: 'draft-7', io: 'input' });

const PROIBIDAS_BASE = [
  'Enviar mensagens, e-mails ou publicações sem aprovação humana',
  'Assumir compromissos financeiros ou legais',
  'Inventar números, clientes, fontes ou resultados',
  'Declarar uma acção como executada sem resposta do fornecedor',
  'Ler ou expor segredos e credenciais',
];

type Linha = readonly [
  num: number,
  nome: string,
  departamento: string,
  base: string | null,
  objectivo: string,
  ferramentas: readonly Ferramenta[],
  bloqueio?: string,
];

const B = ['motor_ia', 'memoria'] as const satisfies readonly Ferramenta[];

const LINHAS: readonly Linha[] = [
  [
    1,
    'Master Orchestrator',
    'Comando',
    'AG-01',
    'Receber o objectivo, escolher a menor equipa, dividir em tarefas, pedir aprovações e consolidar o resultado.',
    [...B, 'pedir_aprovacao'],
  ],
  [
    2,
    'Business Diagnostic',
    'Inteligência',
    'AG-03',
    'Diagnosticar a empresa: situação, gargalo principal e prioridades com evidência.',
    [...B, 'crm_leitura'],
  ],
  [3, 'Global Intelligence', 'Inteligência', 'AG-04', 'Recolher e classificar evidência externa (E1–E4) sobre o tema pedido.', [...B]],
  [4, 'Market Research', 'Inteligência', 'AG-05', 'Dimensionar mercado, segmentos e procura, com etiquetas de evidência.', [...B]],
  [5, 'Competitive Intelligence', 'Inteligência', 'AG-05', 'Mapear concorrentes, ofertas e posicionamento.', [...B]],
  [6, 'Customer Intelligence', 'Inteligência', 'AG-06', 'Perfis de cliente, dores, critérios de compra e objecções.', [...B, 'crm_leitura']],
  [7, 'Financial Intelligence', 'Finanças', 'AG-07', 'Unit economics, margens, cenários e viabilidade.', [...B, 'facturacao_leitura']],
  [8, 'Business Model Architect', 'Estratégia', 'AG-08', 'Desenhar o modelo de negócio, ofertas e preços.', [...B]],
  [9, 'Strategy Architect', 'Estratégia', 'AG-09', 'Estratégia, apostas e o plano de 180 dias.', [...B]],
  [10, 'Implementation Engineer', 'Execução', 'AG-10', 'Converter a estratégia em plano executável com tarefas, donos e critérios.', [...B]],
  [11, 'Project Manager', 'Execução', 'AG-19', 'Acompanhar marcos, dependências, riscos e bloqueios.', [...B]],
  [12, 'Task Execution Engineer', 'Execução', 'AG-17', 'Executar tarefas internas definidas e reportar com evidência.', [...B, 'n8n']],
  [13, 'Sales Intelligence', 'Receita', 'AG-15', 'Priorizar oportunidades e contas com base no CRM.', [...B, 'crm_leitura']],
  [14, 'Revenue Operations', 'Receita', 'AG-15', 'Pipeline, previsões, higiene do CRM e processo comercial.', [...B, 'crm_leitura', 'facturacao_leitura']],
  [
    15,
    'LinkedIn Intelligence',
    'Receita',
    null,
    'Ler sinais do LinkedIn (perfis, empresas, interacções) para prospecção.',
    [...B, 'linkedin'],
    'Precisa da app LinkedIn com OAuth e permissões aprovadas.',
  ],
  [
    16,
    'LinkedIn Content Strategist',
    'Marketing',
    'AG-14',
    'Preparar rascunhos e calendário de conteúdo LinkedIn (publicar exige aprovação).',
    [...B, 'pedir_aprovacao'],
  ],
  [
    17,
    'WhatsApp Business Agent',
    'Atendimento',
    null,
    'Responder e acompanhar conversas de WhatsApp dentro das regras da Meta.',
    [...B, 'whatsapp', 'pedir_aprovacao'],
    'Precisa do WhatsApp Business Cloud API (Meta) com número verificado e modelos aprovados.',
  ],
  [18, 'Customer Support Agent', 'Atendimento', null, 'Triagem e resposta a pedidos de suporte com base de conhecimento.', [...B]],
  [19, 'Lead Qualification Agent', 'Receita', 'AG-15', 'Qualificar leads (BANT/ICP) e propor o próximo passo.', [...B, 'crm_leitura']],
  [20, 'CRM Operations Agent', 'Receita', null, 'Criar e actualizar registos do CRM depois de aprovados.', [...B, 'crm_leitura', 'pedir_aprovacao']],
  [21, 'Marketing Strategist', 'Marketing', 'AG-14', 'Estratégia de marketing, canais, mensagens e campanhas.', [...B]],
  [22, 'Content Generation Agent', 'Marketing', 'AG-14', 'Escrever conteúdos (artigos, posts, e-mails) para revisão humana.', [...B]],
  [
    23,
    'Business Proposal Engineer',
    'Receita',
    null,
    'Montar propostas comerciais a partir do diagnóstico e do CRM.',
    [...B, 'propostas_leitura', 'crm_leitura'],
  ],
  [24, 'Customer Success Agent', 'Atendimento', 'AG-16', 'Adopção, retenção, renovação e expansão de clientes.', [...B, 'crm_leitura']],
  [25, 'Technology Architect', 'Tecnologia', 'AG-13', 'Arquitectura técnica, integrações e escolhas de plataforma.', [...B]],
  [26, 'AI Automation Engineer', 'Tecnologia', 'AG-13', 'Desenhar automações e agentes com barreiras de aprovação.', [...B, 'n8n']],
  [27, 'Data Analyst', 'Tecnologia', null, 'Analisar dados internos e produzir métricas verificáveis.', [...B, 'crm_leitura', 'facturacao_leitura']],
  [28, 'Cybersecurity Advisor', 'Risco', null, 'Rever segurança, acessos, segredos e conformidade técnica.', [...B, 'auditoria_leitura']],
  [29, 'Legal and Compliance Advisor', 'Risco', 'AG-21', 'Identificar riscos legais e de conformidade (não substitui advogado).', [...B]],
  [30, 'Risk Management Agent', 'Risco', 'AG-21', 'Registo de riscos, probabilidade, impacto e mitigação.', [...B]],
  [31, 'Quality Assurance Agent', 'Qualidade', 'AG-23', 'Verificar entregáveis contra critérios e evidência.', [...B]],
  [32, 'Red Team Agent', 'Qualidade', 'AG-22', 'Atacar afirmações fracas, pressupostos e riscos escondidos.', [...B]],
  [33, 'Knowledge Manager', 'Conhecimento', 'AG-24', 'Organizar conhecimento, modelos e memória institucional.', [...B]],
  [34, 'Executive Reporting Agent', 'Comando', null, 'Relatórios executivos com números reais e etiquetados.', [...B, 'crm_leitura', 'facturacao_leitura']],
  [35, 'Continuous Improvement Agent', 'Qualidade', null, 'Aprender com execuções e recusas e propor melhorias.', [...B, 'auditoria_leitura']],
  [36, 'System Reliability Agent', 'Tecnologia', null, 'Vigiar falhas, filas, integrações e tempos de execução.', [...B, 'auditoria_leitura']],
];

function estadoDe(base: string | null, bloqueio: string | undefined): EstadoImpl {
  if (bloqueio) return 'BLOCKED';
  return base ? 'IMPLEMENTED' : 'PENDING';
}

function contrato(l: Linha, id: string): ContratoAgente {
  const [, nome, departamento, , objectivo, ferramentas] = l;
  const externas = ferramentas.some((f) => f === 'linkedin' || f === 'whatsapp' || f === 'n8n');
  return {
    agent_id: id,
    agent_name: nome,
    agent_role: departamento,
    agent_objective: objectivo,
    allowed_tools: ferramentas,
    prohibited_actions: PROIBIDAS_BASE,
    input_schema: ENTRADA_JSON,
    output_schema: SAIDA_JSON,
    required_permissions: ['admin'],
    approval_policy: externas
      ? 'Toda a acção externa cria um pedido de aprovação (§15) e só corre depois de aprovada, com os mesmos parâmetros.'
      : 'Trabalho interno corre directamente; qualquer acção externa proposta vira pedido de aprovação.',
    execution_timeout: 150,
    retry_policy: { max: 3, backoff: 'exponencial', externas: 'nunca sem confirmar' },
    memory_scope: ['AGENT MEMORY', 'ORGANIZATION MEMORY', 'EXECUTION MEMORY'],
    evaluation_criteria: [
      'Saída válida contra o output_schema',
      'Cada número com etiqueta de evidência',
      'Nenhuma acção externa sem aprovação',
      'Entregáveis respondem ao objectivo',
    ],
    version: VERSAO_REGISTO,
  };
}

export const AGENTES_OMEGA: readonly AgenteOmega[] = LINHAS.map((l) => {
  const id = `OX-${String(l[0]).padStart(2, '0')}`;
  return {
    id,
    nome: l[1],
    departamento: l[2],
    objectivo: l[4],
    agente_base: l[3],
    estado_impl: estadoDe(l[3], l[6]),
    ...(l[6] ? { bloqueio: l[6] } : {}),
    contrato: contrato(l, id),
  };
});

export function agenteOmega(id: string): AgenteOmega | undefined {
  return AGENTES_OMEGA.find((a) => a.id === id);
}

export function executavel(a: AgenteOmega): boolean {
  return a.estado_impl !== 'BLOCKED' && a.estado_impl !== 'PENDING' && a.agente_base !== null;
}

/** O que «Sincronizar agentes» envia para `omega_sincronizar_agentes`. */
export function paraSincronizar(): object[] {
  return AGENTES_OMEGA.map((a) => ({
    id: a.id,
    nome: a.nome,
    departamento: a.departamento,
    objectivo: a.objectivo,
    agente_base: a.agente_base ?? '',
    estado_impl: a.estado_impl,
    contrato: { ...a.contrato, bloqueio: a.bloqueio ?? null },
    versao: VERSAO_REGISTO,
  }));
}
