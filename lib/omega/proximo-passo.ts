import type { EstadoImpl } from './registo-agentes';
import type { EstadoIntegracao, IdIntegracao } from './integracoes';

/**
 * OMX-NEXT — O próximo passo. Do registo de implementação e do estado real
 * das integrações sai UMA coisa a fazer: o passo-a-passo humano (onde
 * clicar, que conta criar, que variável pôr na Vercel) e um prompt avançado,
 * no estilo CODEFORGE, para colar na sessão do Claude Code.
 * Nenhum passo pede para colar segredos no chat: vão sempre para a Vercel.
 */

export interface Guia {
  readonly titulo: string;
  readonly porque: string;
  readonly passos: readonly string[];
  readonly prompt: string;
}

export interface TarefaRegisto {
  readonly task_id: string;
  readonly titulo: string;
  readonly objectivo: string;
  readonly estado: EstadoImpl;
  readonly dependencias: readonly string[];
  readonly criterios: readonly string[];
  readonly evidencia: string;
  readonly bloqueios: string;
  readonly proxima_accao: string;
  readonly guia?: Guia;
}

const RODAPE = [
  'Regras: segue CODEFORGE 3000 (requisitos com ID, testes ligados, nada VERIFIED sem evidência) e ZABATAINA 3000 (etiquetas de evidência, nada inventado).',
  'Nunca me peças para colar segredos no chat; usa as variáveis da Vercel ou o formulário seguro de credenciais.',
  'No fim, reporta por entregável: IMPLEMENTED / TESTED / VERIFIED / BLOCKED / PENDING, com evidência, limitações e a próxima acção.',
].join('\n');

function prompt(objectivo: string, criterios: readonly string[], verificar: readonly string[]): string {
  return [
    `OBJECTIVO: ${objectivo}`,
    `CRITÉRIOS DE ACEITAÇÃO:\n${criterios.map((c, i) => `  AC-${i + 1}. ${c}`).join('\n')}`,
    `VERIFICAÇÕES OBRIGATÓRIAS:\n${verificar.map((c) => `  - ${c}`).join('\n')}`,
    RODAPE,
  ].join('\n\n');
}

export const GUIAS_INTEGRACAO: Readonly<Record<IdIntegracao, Guia>> = {
  nvidia: {
    titulo: 'Ligar o motor de IA (NVIDIA)',
    porque: 'Sem o motor, o Centro de Comando só escolhe a equipa por pistas no texto e nenhum agente corre.',
    passos: [
      'Revogue primeiro a chave NVIDIA que ficou exposta: build.nvidia.com → o seu perfil → API Keys → apagar a antiga.',
      'Crie uma chave nova em build.nvidia.com → «Get API Key». Copie-a (começa por nvapi-).',
      'Vercel → projecto agoramoz → Settings → Environment Variables → NVIDIA_API_KEY = (a chave), ambiente Production.',
      'Na mesma página confirme AGENTES_ENGINE = nvidia.',
      'Deployments → o último → «Redeploy».',
      'Volte a Modo avançado → Integrações → «Verificar agora» em NVIDIA. Deve ficar «Disponível».',
    ],
    prompt: prompt(
      'Confirmar que o motor NVIDIA está ligado ao OMEGA X em produção e correr a primeira execução real.',
      [
        'Integração nvidia em AVAILABLE no /admin/omega/integracoes',
        'Uma execução de OX-09 termina em SUCCEEDED com saída válida',
        'Nenhum segredo aparece em logs ou no git',
      ],
      [
        'Ler os runtime logs da Vercel do último deploy',
        'Consultar omega_execucoes (estado, modelo, erro) por SQL só de leitura',
        'Mostrar a evidência (id da execução e estado)',
      ],
    ),
  },
  supabase: {
    titulo: 'Confirmar o Supabase',
    porque: 'Sem a base, nada fica registado.',
    passos: ['Vercel → Settings → Environment Variables: confirme SUPABASE_URL e SUPABASE_ANON_KEY (Production).', 'Redeploy e «Verificar agora».'],
    prompt: prompt('Diagnosticar a ligação Supabase do OMEGA X.', ['supabase em AVAILABLE'], ['Ver runtime logs', 'Testar /auth/v1/health']),
  },
  paypal: {
    titulo: 'Ligar o PayPal (pagamento com cartão sem conta)',
    porque: 'Os diagnósticos pagos usam o PayPal; o cartão sem conta precisa de «PayPal Account Optional».',
    passos: [
      'developer.paypal.com → Apps & Credentials → modo Live → a sua app → copie Client ID e Secret.',
      'Vercel → Environment Variables: PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_ENV = live (Production).',
      'paypal.com (conta Business) → Definições → Pagamentos no site → «PayPal Account Optional» = Ligado.',
      'Redeploy; depois Integrações → «Verificar agora» em PayPal.',
      'Em /admin/loja confirme os preços (US$ 1 Express até 31/01/2027; depois US$ 99) para abrir a compra.',
    ],
    prompt: prompt(
      'Validar o checkout PayPal (conta e cartão) dos diagnósticos pagos em produção.',
      [
        'paypal em AVAILABLE (token emitido)',
        'Uma compra de teste de US$ 1 com cartão conclui e aparece na facturação',
        'O preço muda sozinho para US$ 99 depois de 31/01/2027',
      ],
      ['Ler os logs de /api/loja/*', 'Confirmar o webhook PAYPAL_WEBHOOK_ID', 'Não usar cartões reais de terceiros'],
    ),
  },
  cal: {
    titulo: 'Ligar o Cal.com',
    porque: 'A agenda das reuniões vem do Cal.com.',
    passos: [
      'cal.com → o seu evento → copie o link público.',
      'Vercel → CAL_LINK = (o link). Opcional: CAL_API_KEY (cal.com → Settings → Developer → API Keys).',
      'Redeploy e «Verificar agora».',
    ],
    prompt: prompt('Ligar o Cal.com ao OMEGA X.', ['cal em AVAILABLE'], ['Abrir a página de marcação pública', 'Ver o webhook CAL_WEBHOOK_SECRET']),
  },
  n8n: {
    titulo: 'Ligar o n8n',
    porque: 'Os workflows aprovados são criados no n8n.',
    passos: [
      'No n8n: Settings → n8n API → «Create an API key».',
      'Vercel → N8N_BASE_URL (ex.: https://a-sua-instancia) e N8N_API_KEY.',
      'Redeploy e «Verificar agora».',
    ],
    prompt: prompt(
      'Ligar o n8n ao OMEGA X e criar um workflow de teste desligado.',
      ['n8n em AVAILABLE', 'Workflow de teste criado inactivo'],
      ['Listar workflows pela API', 'Nunca activar sem aprovação'],
    ),
  },
  resend: {
    titulo: 'Ligar o Resend (e-mail)',
    porque: 'Os e-mails aprovados (follow-up, confirmações) saem pelo Resend.',
    passos: ['resend.com → API Keys → «Create API Key» (Sending access).', 'Vercel → RESEND_API_KEY.', 'Redeploy e «Verificar agora».'],
    prompt: prompt(
      'Ligar o Resend ao OMEGA X.',
      ['resend em AVAILABLE', 'Domínio agoramoz.com verificado'],
      ['Ver o domínio no Resend', 'Enviar só para um endereço interno de teste'],
    ),
  },
  linkedin: {
    titulo: 'Preparar o LinkedIn (app e OAuth)',
    porque: 'Os agentes LinkedIn (OX-15) só podem ler ou publicar com uma app aprovada pelo LinkedIn.',
    passos: [
      'linkedin.com/developers → «Create app» → associe a página da empresa AGORAMOZ (precisa de ser administrador da página).',
      'Na app → Products → peça «Sign In with LinkedIn using OpenID Connect» e «Share on LinkedIn». Para dados de empresas, «Community Management API» (exige revisão do LinkedIn).',
      'Auth → Authorized redirect URLs → https://www.agoramoz.com/api/linkedin/callback',
      'Copie Client ID e Client Secret → Vercel → LINKEDIN_CLIENT_ID e LINKEDIN_CLIENT_SECRET.',
      'Redeploy e cole o prompt abaixo para eu implementar o fluxo OAuth.',
    ],
    prompt: prompt(
      'Implementar o fluxo OAuth do LinkedIn (OX-15/OX-16) com tokens guardados cifrados no servidor e publicação só depois de aprovação OMEGA.',
      [
        'Rota /api/linkedin/callback com state anti-CSRF',
        'Token guardado cifrado, nunca no browser nem no git',
        'Publicar um post exige aprovação EXTERNAL_COMMUNICATION com o texto exacto',
        'linkedin passa a AVAILABLE só depois de uma chamada real à API',
      ],
      ['Testes unitários do state e da cifra', 'Teste manual: ligar a conta e publicar um rascunho aprovado', 'Abrir PR e pedir aprovação antes de publicar'],
    ),
  },
  whatsapp: {
    titulo: 'Preparar o WhatsApp Business (Meta)',
    porque: 'O OX-17 só pode falar no WhatsApp pela Cloud API oficial, com número verificado e modelos aprovados.',
    passos: [
      'business.facebook.com → confirme que a empresa AGORAMOZ está verificada (Definições → Centro de segurança).',
      'developers.facebook.com → «Create app» → tipo Business → adicione o produto WhatsApp.',
      'WhatsApp → API Setup → adicione e verifique o número da empresa (não pode estar em uso na app WhatsApp normal).',
      'Crie um utilizador de sistema (Business Settings → System users) com permissão whatsapp_business_messaging e gere um token permanente.',
      'Vercel → WHATSAPP_CLOUD_TOKEN e WHATSAPP_PHONE_NUMBER_ID. Redeploy e «Verificar agora».',
      'WhatsApp Manager → Message templates → crie e submeta os modelos (ex.: seguimento de diagnóstico).',
    ],
    prompt: prompt(
      'Ligar o OX-17 WhatsApp Business ao OMEGA X: envio só de modelos aprovados, com aprovação humana por mensagem e registo da resposta da Meta.',
      [
        'whatsapp em AVAILABLE',
        'Envio exige aprovação EXTERNAL_COMMUNICATION',
        'O id da mensagem devolvido pela Meta fica na execução',
        'Webhook de estado verificado por assinatura',
      ],
      ['Enviar só para um número interno de teste', 'Ver o estado da mensagem no webhook', 'Abrir PR e pedir aprovação'],
    ),
  },
  vercel: {
    titulo: 'Vercel',
    porque: 'Alojamento da aplicação.',
    passos: ['Nada a fazer se a aplicação já corre em www.agoramoz.com.'],
    prompt: prompt('Confirmar o deploy de produção.', ['Último deploy READY'], ['Ver o estado do deploy']),
  },
};

const G = GUIAS_INTEGRACAO;

export const REGISTO: readonly TarefaRegisto[] = [
  t(
    'OMX-001',
    'Interruptor «Operação | Modo avançado»',
    'Segunda aba no admin, só para administradores.',
    'TESTED',
    [],
    ['Só admin vê o Modo avançado', 'A rota escolhe o modo'],
    'lib/admin/navegacao.test.ts',
    '',
    'Publicar e confirmar no browser.',
  ),
  t(
    'OMX-002',
    'Base de dados OMEGA (0046)',
    'Tabelas com organization_id, RLS e funções só admin com auditoria.',
    'IMPLEMENTED',
    [],
    ['Migração aplicada', 'RPCs com exigir_papel e search_path fixo'],
    'lib/admin/rpc.test.ts contra o SQL',
    'Migração por aplicar em produção.',
    'Aplicar a 0046 com a sua aprovação.',
    {
      titulo: 'Aplicar a migração 0046',
      porque: 'Sem as tabelas, o Modo avançado mostra «SEM DADOS» e não regista execuções.',
      passos: [
        'Responda na sessão: «Aplica a migração 0046 e publica o Modo avançado».',
        'Depois do deploy, entre em Modo avançado → Agentes → «Sincronizar agentes».',
        'Em Estado → «Sincronizar registo».',
      ],
      prompt: prompt(
        'Aplicar a migração 0046_omega em produção, publicar e sincronizar o registo dos 36 agentes.',
        ['As 8 tabelas omega_* existem com RLS', 'omega_agentes tem 36 linhas', 'A Visão geral mostra contagens reais'],
        ['SQL só de leitura para confirmar', 'Deploy READY', 'Captura do /admin/omega'],
      ),
    },
  ),
  t(
    'OMX-003',
    'Registo dos 36 agentes',
    'Contrato completo por agente; executável só quem tem base real.',
    'TESTED',
    ['OMX-002'],
    ['36 contratos com os 15 campos', 'Nenhum agente sem base marcado IMPLEMENTED'],
    'lib/omega/omega.test.ts',
    '',
    'Sincronizar em produção.',
  ),
  t(
    'OMX-004',
    'Motor de execução',
    'Estados, tentativas com backoff, idempotência, cancelamento, limite de concorrência.',
    'TESTED',
    ['OMX-002'],
    ['Transições inválidas recusadas no código e na base', 'A mesma chave não cria duas execuções'],
    'lib/omega/omega.test.ts',
    '',
    'Correr a primeira execução real.',
  ),
  t(
    'OMX-005',
    'Master Orchestrator',
    'Menor equipa, saída validada por zod, acções externas viram aprovação.',
    'TESTED',
    ['OMX-003', 'OMX-004'],
    ['Equipa de 1 a 4 agentes executáveis', 'Saída inválida nunca é aceite'],
    'lib/omega/omega.test.ts',
    'Precisa do motor NVIDIA ligado.',
    'Ligar a NVIDIA.',
    G.nvidia,
  ),
  t(
    'OMX-006',
    'Aprovações humanas',
    'Categorias §15, hash dos parâmetros, expiração, motivo.',
    'IMPLEMENTED',
    ['OMX-002'],
    ['Hash diferente recusa a decisão', 'Recusa exige motivo'],
    'Funções SQL na 0046',
    '',
    'Verificar em produção com uma aprovação real.',
  ),
  t(
    'OMX-007',
    'Estado das integrações',
    'Verificação real por integração, sem segredos na base.',
    'TESTED',
    [],
    ['AVAILABLE só com resposta do fornecedor'],
    'lib/omega/omega.test.ts',
    '',
    'Carregar em «Verificar agora».',
  ),
  t(
    'OMX-008',
    'LinkedIn (OX-15)',
    'Ler e publicar no LinkedIn com OAuth e aprovação.',
    'BLOCKED',
    ['OMX-006'],
    ['App aprovada', 'OAuth implementado'],
    '',
    'Falta a app LinkedIn, as permissões e o fluxo OAuth.',
    'Criar a app LinkedIn.',
    G.linkedin,
  ),
  t(
    'OMX-009',
    'WhatsApp Business (OX-17)',
    'Conversas WhatsApp pela Cloud API.',
    'BLOCKED',
    ['OMX-006'],
    ['Número verificado', 'Modelos aprovados'],
    '',
    'Falta a conta Meta Business, o número e o token.',
    'Preparar a Meta.',
    G.whatsapp,
  ),
  t(
    'OMX-010',
    'Memória',
    'Reaproveita a memória dos agentes (0043).',
    'IMPLEMENTED',
    [],
    ['Notas fixas lidas antes de cada pedido'],
    'lib/agentes/memoria.test.ts',
    '',
    'Ligar a memória às execuções OMEGA (fase 2).',
  ),
  t('OMX-011', 'Construtor visual de workflows', 'Fase 2.', 'PENDING', ['OMX-004'], [], '', '', 'Planear na fase 2.'),
  t('OMX-012', 'Knowledge Hub com pesquisa semântica', 'Fase 2.', 'PENDING', ['OMX-010'], [], '', '', 'Planear na fase 2.'),
  t('OMX-013', 'Multi-organização', 'Fase 3: as tabelas já têm organization_id.', 'PENDING', ['OMX-002'], [], '', '', 'Planear na fase 3.'),
];

function t(
  task_id: string,
  titulo: string,
  objectivo: string,
  estado: EstadoImpl,
  dependencias: string[],
  criterios: string[],
  evidencia: string,
  bloqueios: string,
  proxima_accao: string,
  guia?: Guia,
): TarefaRegisto {
  return { task_id, titulo, objectivo, estado, dependencias, criterios, evidencia, bloqueios, proxima_accao, ...(guia ? { guia } : {}) };
}

/** Ordem de prioridade: primeiro o que desbloqueia a execução, depois a receita, depois os canais. */
const PRIORIDADE: readonly IdIntegracao[] = ['supabase', 'nvidia', 'paypal', 'resend', 'cal', 'n8n', 'linkedin', 'whatsapp'];

export interface ProximoPasso extends Guia {
  readonly origem: string;
}

/**
 * Sem tabelas (migração por aplicar) → aplicar a 0046. Depois, a primeira
 * integração por prioridade que não está disponível. Depois, a primeira
 * tarefa bloqueada com guia.
 */
export function proximoPasso(o: {
  tabelasExistem: boolean;
  integracoes: Partial<Record<IdIntegracao, EstadoIntegracao>>;
  registo?: readonly TarefaRegisto[];
}): ProximoPasso | null {
  const registo = o.registo ?? REGISTO;
  if (!o.tabelasExistem) {
    const g = registo.find((x) => x.task_id === 'OMX-002')?.guia;
    if (g) return { ...g, origem: 'OMX-002' };
  }
  for (const id of PRIORIDADE) {
    const e = o.integracoes[id];
    if (e && e !== 'AVAILABLE') return { ...GUIAS_INTEGRACAO[id], origem: `integração ${id}` };
  }
  const tarefa = registo.find((x) => x.estado === 'BLOCKED' && x.guia);
  return tarefa?.guia ? { ...tarefa.guia, origem: tarefa.task_id } : null;
}

/** O que «Sincronizar registo» envia para `omega_sincronizar_registo`. */
export function registoParaSincronizar(): object[] {
  return REGISTO.map((r) => ({ ...r }));
}
