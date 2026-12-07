/**
 * ORQ-CAT-01 — Automações prontas para o n8n. Cada uma diz o que faz, quando
 * corre, que agentes são responsáveis e se toca no exterior. Tudo o que envia,
 * publica ou mexe em dinheiro leva um passo de «Aprovação humana» (nó Wait do
 * n8n, retomado por webhook) antes da acção: os agentes propõem, uma pessoa
 * decide. O JSON gerado importa-se no n8n (Workflows → Import from file) ou
 * cria-se pela API, sempre inactivo.
 */

export type Classe = 'leitura' | 'interna' | 'externa' | 'financeira';

export const ROTULO_CLASSE: Readonly<Record<Classe, string>> = {
  leitura: 'Só leitura',
  interna: 'Interna',
  externa: 'Envia para fora',
  financeira: 'Dinheiro',
};

/** Só as de leitura correm sem aprovação no fluxo; as outras param no nó «Aprovação humana». */
export const precisaAprovacaoNoFluxo = (c: Classe): boolean => c !== 'leitura';

export interface Automacao {
  readonly id: string;
  readonly nome: string;
  readonly descricao: string;
  readonly gatilho:
    | { readonly tipo: 'webhook' }
    | {
        readonly tipo: 'agenda';
        readonly cron: string;
        readonly quando: string;
      };
  readonly classe: Classe;
  /** O agente que pensa o passo (é chamado pelo n8n em /api/orquestra/agente). */
  readonly agente: string;
  /** Quem mais responde pela automação (desenho, qualidade, dados). */
  readonly responsaveis: readonly string[];
  /** O pedido que o n8n faz ao agente. */
  readonly pedido: string;
  /** A acção final, depois da aprovação quando a há. */
  readonly accao: string;
}

export const AUTOMACOES: readonly Automacao[] = [
  {
    id: 'lead-triagem',
    nome: 'Triagem de lead novo',
    descricao: 'Cada diagnóstico submetido é lido pelo agente de cliente, que propõe a prioridade e a próxima acção.',
    gatilho: { tipo: 'webhook' },
    classe: 'interna',
    agente: 'AG-06',
    responsaveis: ['AG-03', 'AG-15'],
    pedido: 'Classifica este lead (prioridade alta, média ou baixa), explica porquê e propõe a próxima acção.',
    accao: 'Regista a próxima acção na oportunidade',
  },
  {
    id: 'lead-alerta-whatsapp',
    nome: 'Alerta de lead quente',
    descricao: 'Quando a triagem dá prioridade alta, prepara a mensagem de alerta para a equipa comercial.',
    gatilho: { tipo: 'webhook' },
    classe: 'externa',
    agente: 'AG-15',
    responsaveis: ['AG-06', 'AG-17'],
    pedido: 'Escreve um alerta curto (até 300 caracteres) para a equipa comercial sobre este lead, sem dados pessoais.',
    accao: 'Envia o alerta por WhatsApp ou e-mail à equipa',
  },
  {
    id: 'proposta-seguimento',
    nome: 'Seguimento de proposta (D+3)',
    descricao: 'Três dias depois de enviar uma proposta, o agente de vendas escreve o seguimento.',
    gatilho: {
      tipo: 'agenda',
      cron: '0 9 * * 1-5',
      quando: 'Dias úteis às 09:00',
    },
    classe: 'externa',
    agente: 'AG-15',
    responsaveis: ['AG-16', 'AG-02'],
    pedido: 'Escreve o e-mail de seguimento desta proposta: lembra o valor para o cliente e pede uma decisão com data.',
    accao: 'Envia o e-mail ao cliente',
  },
  {
    id: 'sequencia-follow-up',
    nome: 'Sequência de follow-up',
    descricao:
      'Todas as manhãs, junta os follow-ups devidos por fase (lib/crm/prioridade.ts), pede ao agente comercial que afine cada rascunho e envia só o que uma pessoa aprovar.',
    gatilho: { tipo: 'agenda', cron: '0 7 * * 1-5', quando: 'Dias úteis às 7h (UTC), 9h em Maputo' },
    classe: 'externa',
    agente: 'AG-03',
    responsaveis: ['AG-06', 'AG-15'],
    pedido: 'Afina este rascunho de follow-up para o contacto e a fase indicados. Mantém o tom curto e profissional, em português de Moçambique.',
    accao: 'Envia o e-mail ou a mensagem aprovada e regista a actividade na oportunidade',
  },
  {
    id: 'relatorio-semanal',
    nome: 'Relatório semanal da direcção',
    descricao: 'Às segundas, o orquestrador resume o funil, as reuniões e o que está parado.',
    gatilho: { tipo: 'agenda', cron: '0 8 * * 1', quando: 'Segundas às 08:00' },
    classe: 'leitura',
    agente: 'AG-01',
    responsaveis: ['AG-02', 'AG-19'],
    pedido: 'Resume a semana: funil, reuniões, oportunidades paradas e as 3 decisões que a direcção deve tomar.',
    accao: 'Guarda o relatório no painel',
  },
  {
    id: 'news-radar',
    nome: 'Radar de notícias do mercado',
    descricao: 'Todas as manhãs, o agente de evidência lê as fontes e propõe as notícias a publicar.',
    gatilho: {
      tipo: 'agenda',
      cron: '30 7 * * *',
      quando: 'Todos os dias às 07:30',
    },
    classe: 'externa',
    agente: 'AG-04',
    responsaveis: ['AG-05', 'AG-14', 'AG-22'],
    pedido: 'Das fontes dadas, escolhe até 3 notícias relevantes para empresas em Moçambique, com fonte e porquê.',
    accao: 'Publica as notícias aprovadas em agoramoz.com/news',
  },
  {
    id: 'factura-lembrete',
    nome: 'Lembrete de factura vencida',
    descricao: 'O agente financeiro prepara o lembrete das facturas vencidas, com o tom certo para cada cliente.',
    gatilho: {
      tipo: 'agenda',
      cron: '0 10 * * 2,4',
      quando: 'Terças e quintas às 10:00',
    },
    classe: 'financeira',
    agente: 'AG-07',
    responsaveis: ['AG-15', 'AG-21'],
    pedido: 'Para cada factura vencida, escreve um lembrete cordial com o valor, o prazo e a forma de pagamento.',
    accao: 'Envia o lembrete ao cliente',
  },
  {
    id: 'qualidade-site',
    nome: 'Verificação diária do site',
    descricao: 'O agente de engenharia confirma que as páginas principais respondem e que o formulário funciona.',
    gatilho: {
      tipo: 'agenda',
      cron: '0 6 * * *',
      quando: 'Todos os dias às 06:00',
    },
    classe: 'leitura',
    agente: 'CF18',
    responsaveis: ['CF19', 'CF01'],
    pedido: 'Com os códigos de resposta dados, diz o que está em baixo, a gravidade e o que verificar primeiro.',
    accao: 'Regista o estado no painel',
  },
  {
    id: 'reuniao-preparacao',
    nome: 'Preparação de reunião',
    descricao: 'Uma hora antes de cada reunião, o agente de diagnóstico prepara o resumo do cliente.',
    gatilho: { tipo: 'webhook' },
    classe: 'interna',
    agente: 'AG-03',
    responsaveis: ['AG-06', 'AG-15'],
    pedido: 'Prepara um resumo de uma página para esta reunião: situação, dores, perguntas a fazer e oferta provável.',
    accao: 'Anexa o resumo à reunião',
  },
];

export function automacaoPorId(id: string): Automacao | undefined {
  return AUTOMACOES.find((a) => a.id === id);
}

/** Um nó no formato do n8n (versão de esquema 1). */
interface NoN8n {
  id: string;
  name: string;
  type: string;
  typeVersion: number;
  position: [number, number];
  parameters: Record<string, unknown>;
  webhookId?: string;
}

/**
 * O fluxo n8n de uma automação: gatilho → agente AGORAMOZ (HTTP) → [aprovação
 * humana] → acção. A chave do webhook do AGORAMOZ fica numa credencial do n8n
 * («Header Auth», nome `x-agoramoz-n8n`), nunca no JSON.
 */
export function workflowN8n(
  a: Automacao,
  base: string,
): {
  name: string;
  nodes: NoN8n[];
  connections: Record<string, unknown>;
  settings: Record<string, unknown>;
} {
  const nos: NoN8n[] = [];
  const x = (i: number): [number, number] => [240 * i, 300];
  const gatilho: NoN8n =
    a.gatilho.tipo === 'webhook'
      ? {
          id: 'gatilho',
          name: 'Gatilho',
          type: 'n8n-nodes-base.webhook',
          typeVersion: 2,
          position: x(0),
          parameters: {
            httpMethod: 'POST',
            path: `agoramoz-${a.id}`,
            responseMode: 'onReceived',
          },
          webhookId: `agoramoz-${a.id}`,
        }
      : {
          id: 'gatilho',
          name: 'Gatilho',
          type: 'n8n-nodes-base.scheduleTrigger',
          typeVersion: 1.2,
          position: x(0),
          parameters: {
            rule: {
              interval: [{ field: 'cronExpression', expression: a.gatilho.cron }],
            },
          },
        };
  nos.push(gatilho);
  nos.push({
    id: 'agente',
    name: `Agente ${a.agente}`,
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: 4.2,
    position: x(1),
    parameters: {
      method: 'POST',
      url: `${base.replace(/\/$/, '')}/api/orquestra/agente`,
      authentication: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
      sendBody: true,
      specifyBody: 'json',
      jsonBody: `={{ JSON.stringify({ automacao: ${JSON.stringify(a.id)}, agente: ${JSON.stringify(a.agente)}, pedido: ${JSON.stringify(a.pedido)}, contexto: JSON.stringify($json).slice(0, 8000) }) }}`,
      options: { timeout: 130000 },
    },
  });
  const ligacoes: Record<string, unknown> = {
    Gatilho: {
      main: [[{ node: `Agente ${a.agente}`, type: 'main', index: 0 }]],
    },
  };
  let anterior = `Agente ${a.agente}`;
  let i = 2;
  if (precisaAprovacaoNoFluxo(a.classe)) {
    nos.push({
      id: 'aprovacao',
      name: 'Aprovação humana',
      type: 'n8n-nodes-base.wait',
      typeVersion: 1.1,
      position: x(i++),
      parameters: { resume: 'webhook', httpMethod: 'POST', options: {} },
      webhookId: `agoramoz-${a.id}-aprovacao`,
    });
    ligacoes[anterior] = {
      main: [[{ node: 'Aprovação humana', type: 'main', index: 0 }]],
    };
    anterior = 'Aprovação humana';
  }
  nos.push({
    id: 'accao',
    name: 'Acção',
    type: 'n8n-nodes-base.noOp',
    typeVersion: 1,
    position: x(i),
    parameters: {},
  });
  ligacoes[anterior] = { main: [[{ node: 'Acção', type: 'main', index: 0 }]] };
  return {
    name: `AGORAMOZ · ${a.nome}`,
    nodes: nos,
    connections: ligacoes,
    settings: { executionOrder: 'v1' },
  };
}
