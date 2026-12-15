import { z } from 'zod';

/**
 * Validação de configuração no arranque.
 *
 * Porque existe: sem isto, uma variável em falta ou malformada só se revela no
 * primeiro pedido que a usa — em produção, no meio de um fluxo, com uma
 * mensagem obscura. Aqui falha no arranque, com o nome do que está errado.
 *
 * Regra que atravessa este ficheiro: **nunca imprimir valores**. As mensagens
 * de erro nomeiam a variável e descrevem o formato esperado, nada mais. Um
 * `process.exit` a despejar uma chave para os logs da plataforma seria pior do
 * que a falha que se está a diagnosticar.
 */

/**
 * `NEXT_PUBLIC_*` são substituídas em tempo de build e chegam ao browser.
 * Nunca pôr aqui nada que não possa ser lido por qualquer visitante.
 */
const publicSchema = z.object({
  /**
   * OPCIONAL, e é assim de propósito. `content/site.ts` já tem
   * `?? 'https://agoramoz.com'`, e a variável não está definida nem em
   * desenvolvimento nem no ambiente que serve produção — o site funciona à
   * mesma pelo valor por omissão. Exigi-la aqui partia o build para corrigir
   * um problema que não existe.
   *
   * O que esta validação faz é útil e mais modesto: se alguém a definir, tem
   * de ser um URL absoluto e sem barra final. Uma barra a mais duplica-se em
   * todos os canonicals e no sitemap.
   */
  NEXT_PUBLIC_SITE_URL: z
    .string()
    .url('deve ser um URL absoluto, com esquema (https://…)')
    .refine((v) => !v.endsWith('/'), 'não deve terminar em barra')
    .optional(),
  NEXT_PUBLIC_MOTION_DEBUG: z.enum(['0', '1']).optional(),
});

/**
 * Só no servidor. Qualquer coisa acrescentada aqui fica fora do bundle do
 * cliente porque nunca é referenciada por código de cliente — e o
 * `assertServerOnly` abaixo transforma um engano desses em erro imediato.
 */
const serverSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    VERCEL_ENV: z.enum(['development', 'preview', 'production']).optional(),

    /**
     * Janela e tecto do limitador da rota de diagnóstico. Opcionais com valores
     * por omissão deliberadamente conservadores: um formulário de diagnóstico
     * legítimo é submetido uma vez, não cinco vezes por minuto.
     */
    DIAGNOSTIC_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(5),
    DIAGNOSTIC_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),

    /**
     * Tamanho máximo aceite no corpo do POST. O schema já limita cada campo,
     * mas a validação corre DEPOIS do parse — sem este tecto, um corpo de
     * megabytes é lido para memória antes de ser rejeitado.
     */
    DIAGNOSTIC_MAX_BODY_BYTES: z.coerce.number().int().positive().default(32_768),

    /**
     * A CSP entra em modo de relatório por omissão. Passar a `false` só depois
     * de as violações reportadas serem zero — impor uma política não testada
     * numa página que usa GSAP e fontes injetadas parte o site em silêncio para
     * quem já o tem em cache.
     */
    CSP_REPORT_ONLY: z
      .enum(['true', 'false'])
      .default('true')
      .transform((v) => v === 'true'),

    // ── Persistência ────────────────────────────────────────────────────────
    SUPABASE_URL: z.string().url('deve ser o URL do projeto Supabase').optional(),
    /**
     * Ignora RLS. Só no servidor, nunca com prefixo `NEXT_PUBLIC_`. Se alguma
     * vez aparecer num bundle de cliente, está comprometida e tem de ser rodada.
     */
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(20).optional(),

    /**
     * Chave anónima, sujeita a RLS. Serve a sessão de quem entra no admin.
     *
     * **Sem prefixo `NEXT_PUBLIC_`, de propósito.** A chave é desenhada para
     * poder ser pública, mas mantê-la do lado do servidor significa que o browser
     * nunca recebe um token, não há sessão no `localStorage`, e a CSP continua
     * com `connect-src 'self'`.
     */
    SUPABASE_ANON_KEY: z.string().min(20).optional(),

    /**
     * Interruptor da área administrativa. `off` mantém `/admin` a devolver 404,
     * exactamente como antes de existir autenticação.
     */
    ADMIN: z.enum(['on', 'off']).default('off'),

    /**
     * Interruptor explícito da persistência.
     *
     * `required` — a rota exige base de dados e devolve 503 se ela falhar.
     * `off`      — a rota valida, pontua e regista, mas NÃO persiste.
     *
     * Porque é que existe em vez de ser inferido da presença das chaves:
     * inferir tornaria a maior falha do sistema — aceitar um lead e perdê-lo —
     * num acidente silencioso de configuração. Assim é uma decisão escrita, e o
     * modo `off` grita em cada submissão no log.
     *
     * O valor por omissão é `off` para que um deploy sem as chaves configuradas
     * não parta o formulário em produção. Passar a `required` assim que as
     * chaves estiverem na Vercel.
     */
    DIAGNOSTIC_PERSISTENCE: z.enum(['required', 'off']).default('off'),

    /**
     * Persistência dos eventos analíticos.
     *
     * Explícita e por omissão desligada, pelo mesmo raciocínio de
     * `DIAGNOSTIC_PERSISTENCE`: um sistema de medição que se liga sozinho por
     * inferência é um sistema que ninguém decidiu ligar. Com `off`, a rota
     * responde na mesma e não toca na base.
     */
    ANALYTICS_PERSISTENCE: z.enum(['on', 'off']).default('off'),

    /**
     * Um balde mais largo do que o do diagnóstico, e de propósito: uma visita
     * normal produz vários eventos (entrada, passos do formulário, cliques),
     * enquanto um diagnóstico legítimo é submetido uma vez. Com as vistas de
     * página (D-47) cada página são dois eventos (vista e leitura), e muita
     * gente em Moçambique partilha o IP da operadora móvel (CGNAT): 240.
     */
    ANALYTICS_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(240),

    /**
     * Segredo do resumo diário de visita (`lib/analytics/visita.ts`). Opcional:
     * sem ele, usa-se a chave de serviço, com um rótulo próprio. Definir um
     * segredo dedicado permite rodá-lo sem mexer na chave da base.
     */
    ANALYTICS_SALT: z.string().min(32).optional(),

    /** Slug do questionário usado pela rota pública. */
    DIAGNOSTIC_QUESTIONNAIRE_SLUG: z.string().min(1).default('diagnostico-estrategico'),

    // ── AGORAMOZ Moz News ───────────────────────────────────────────────────
    /**
     * Motor de análise de notícias. `off` mantém a página de apresentação e faz
     * a rota responder 503 — honesto, sem simular análise nenhuma. `lovable`
     * usa a função `analyze-news` do projecto Lovable, chamada só daqui.
     */
    NEWS_ENGINE: z.enum(['off', 'lovable']).default('off'),
    /** URL completo da função, p. ex. `https://<ref>.supabase.co/functions/v1/analyze-news`. */
    LOVABLE_NEWS_FUNCTION_URL: z
      .string()
      .url('deve ser o URL completo da função analyze-news')
      // `http://` só em loopback: é o motor simulado de QA (`.qa/news-motor-simulado.mjs`).
      // Em produção não aponta para nada e não abre porta nenhuma.
      .refine((v) => v.startsWith('https://') || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(v), 'deve usar https')
      .optional(),
    /**
     * Chave anónima do projecto Lovable. É pública por desenho do Supabase, mas
     * fica no servidor na mesma: o browser nunca fala com o motor, e é por isso
     * que o limitador abaixo tem significado.
     */
    LOVABLE_NEWS_API_KEY: z.string().min(20).optional(),
    /**
     * Cada análise gasta créditos de IA na conta Lovable. Tecto por origem
     * apertado de propósito: uma pessoa lê poucas notícias em dez minutos.
     */
    NEWS_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(5),
    NEWS_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(600_000),

    // ── AGORAMOZ Cívico ─────────────────────────────────────────────────────
    /**
     * Motor da consulta cívica. `off` mantém a página `/civico` de apresentação,
     * com o campo desligado, e faz a rota responder 503 — nada é simulado.
     * `lovable` usa o `/api/consulta` do portal cívico, chamado só daqui.
     */
    CIVICO_ENGINE: z.enum(['off', 'lovable']).default('off'),
    /** URL completo da consulta, p. ex. `https://<portal>.lovable.app/api/consulta`. */
    LOVABLE_CIVICO_URL: z
      .string()
      .url('deve ser o URL completo da consulta do portal cívico')
      // `http://` só em loopback: é o motor simulado de QA (`.qa/civico-motor-simulado.mjs`).
      .refine((v) => v.startsWith('https://') || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(v), 'deve usar https')
      .refine((v) => {
        const u = new URL(v);
        return !u.username && !u.password && !u.search && !u.hash;
      }, 'não deve ter credenciais, parâmetros nem fragmento')
      .optional(),
    /**
     * Cada consulta gasta modelos de IA na conta do portal. Tecto por origem:
     * uma pessoa faz uma pergunta e dois ou três seguimentos, não vinte.
     */
    /**
     * `off` (omissão) — a última mensagem enviada ao motor é o TEMA, não a
     * pergunta: o portal publica a última mensagem de cada consulta na sua
     * página de estado. `on` — a pergunta vai em último, como no cliente do
     * portal. Só passar a `on` depois de o portal deixar de publicar as
     * perguntas (ver docs/CIVICO.md).
     */
    CIVICO_PERGUNTA_NO_FIM: z.enum(['off', 'on']).default('off'),
    CIVICO_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
    CIVICO_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(600_000),

    // ── Cursos AGORAMOZ (D-49) ──────────────────────────────────────────────
    /**
     * Motor que escreve os cursos. `off` mantém o criador no admin sem gerar
     * nada (diz o que falta). `zabaedu` chama a função `agoramoz_llm` da app
     * ZabaEdu (Base44), que só reencaminha o pedido para a IA dela: os pedidos,
     * a verificação e o ciclo de correcção são daqui (`lib/cursos`). `kimi` usa
     * a mesma KIMI_API_KEY do News e dos inquéritos (sem pesquisa na internet:
     * as fontes vêm das carregadas ou do texto-base escrito pela IA).
     */
    CURSOS_ENGINE: z.enum(['off', 'zabaedu', 'kimi']).default('off'),
    /** URL completo da função, p. ex. `https://zaba.base44.app/functions/agoramoz_llm`. */
    ZABAEDU_FUNCTION_URL: z
      .string()
      .url('deve ser o URL completo da função agoramoz_llm')
      // `http://` só em loopback: é o motor simulado de QA (`.qa/cursos-motor-simulado.mjs`).
      .refine((v) => v.startsWith('https://') || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(v), 'deve usar https')
      .refine((v) => {
        const u = new URL(v);
        return !u.username && !u.password && !u.search && !u.hash;
      }, 'não deve ter credenciais, parâmetros nem fragmento')
      .optional(),
    /** Segredo partilhado com o motor, enviado nos cabeçalhos `x-agoramoz-chave` (Base44) e `x-servico-token` (serviço novo, segredo SERVICO_TOKEN). */
    ZABAEDU_CHAVE: z.string().min(24, 'deve ter pelo menos 24 caracteres').optional(),

    // ── Propostas com IA (Proposal Engine, Base44) ─────────────────────────
    /**
     * Motor que escreve as propostas a partir do onboarding e do website do
     * cliente. `off` mantém «Criar com IA» na consola a dizer o que falta.
     * `base44` chama a função `agoramoz_llm` da app AGORAMOZ Proposal Engine
     * (Base44), que só reencaminha o pedido para a IA dela: a leitura do
     * website, a verificação das citações e as contas são daqui
     * (`lib/propostas/ia`). Um valor inválido desliga o motor, nunca o site.
     */
    PROPOSTAS_ENGINE: z.enum(['off', 'base44', 'nvidia']).default('off').catch('off'),
    /** Chave da API da NVIDIA (build.nvidia.com, `nvapi-…`), para PROPOSTAS_ENGINE=nvidia. Só no servidor. */
    NVIDIA_API_KEY: z.string().min(20).optional().catch(undefined),
    /** Modelo da NVIDIA para as propostas. */
    NVIDIA_MODEL: z.string().min(3).max(120).default('nvidia/nemotron-3.5-super-vl-120b-a12b').catch('nvidia/nemotron-3.5-super-vl-120b-a12b'),
    /** Só para o QA local (motor simulado em loopback); em produção fica por omissão. */
    NVIDIA_BASE_URL: z
      .string()
      .url()
      .refine((v) => v === 'https://integrate.api.nvidia.com/v1' || /^http:\/\/127\.0\.0\.1:\d+\/v1$/.test(v))
      .default('https://integrate.api.nvidia.com/v1')
      .catch('https://integrate.api.nvidia.com/v1'),
    /** URL completo da função, p. ex. `https://agoramoze-proposal-prime.base44.app/functions/agoramoz_llm`. */
    PROPOSTAS_FUNCTION_URL: z
      .string()
      .url()
      .refine(
        (v) => (v.startsWith('https://') || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(v)) && !new URL(v).username && !new URL(v).search,
        'deve ser https, sem credenciais nem parâmetros',
      )
      .optional()
      .catch(undefined),
    /** Segredo partilhado com a função (cabeçalho `x-agoramoz-chave`); o mesmo valor fica nos segredos do Base44. */
    PROPOSTAS_CHAVE: z.string().min(24).optional().catch(undefined),

    // ── Agendamento (Cal.com) ───────────────────────────────────────────────
    /**
     * `off` — o diagnóstico acaba como sempre, sem ligação de marcação, e o
     * webhook responde 503. `cal` — o fim do diagnóstico oferece a marcação e o
     * webhook grava as reuniões. Explícito, pelo mesmo motivo dos outros
     * interruptores: ninguém liga agendamentos por acidente de configuração.
     */
    SCHEDULING: z.enum(['off', 'cal']).default('off'),
    /** `https://cal.com` na conta alojada; o domínio próprio numa instalação do código aberto. */
    CAL_ORIGIN: z
      .string()
      .url('deve ser um URL')
      .refine((v) => {
        const u = new URL(v);
        return u.protocol === 'https:' && !u.username && !u.password && !u.search && !u.hash && u.pathname === '/';
      }, 'deve ser só a origem https, sem caminho, credenciais nem parâmetros')
      .default('https://cal.com'),
    /** `utilizador/evento`, tal como aparece no link de marcação do Cal. */
    CAL_LINK: z
      .string()
      .regex(/^[A-Za-z0-9_-]{1,64}\/[A-Za-z0-9_-]{1,64}$/, 'deve ser utilizador/evento')
      .optional(),
    /** O segredo do webhook no Cal. Assina cada entrega (`X-Cal-Signature-256`). */
    CAL_WEBHOOK_SECRET: z.string().min(32, 'deve ter pelo menos 32 caracteres').optional(),
    /**
     * Chave da API v2 do Cal.com (Settings → Developer → API keys; começa por
     * `cal_`). Opcional e Sensitive: só servidor. Sem ela, a agenda do painel
     * mostra as reuniões do webhook e não cancela nem reagenda.
     */
    CAL_API_KEY: z
      .string()
      .regex(/^cal_[A-Za-z0-9_]{16,200}$/)
      .optional()
      .catch(undefined),

    // ── ERP (preparado, não ligado) ─────────────────────────────────────────
    /**
     * `off` — o CRM é o interno e o painel mostra «por ligar». `http` — um ERP
     * com API HTTPS; só faz sentido quando existir o adaptador para ele (ver
     * docs/ERP.md). Não há integração simulada: ligar sem adaptador mostra
     * «configurado, adaptador por escrever», nunca dados de mentira.
     */
    ERP_PROVIDER: z.enum(['off', 'http']).default('off'),
    ERP_URL: z
      .string()
      .url('deve ser um URL')
      .refine((v) => v.startsWith('https://'), 'deve usar https')
      .optional(),
    ERP_API_KEY: z.string().min(20, 'deve ter pelo menos 20 caracteres').optional(),

    // ── Inquéritos ──────────────────────────────────────────────────────────
    /**
     * `off` — `/i/…` e `/api/inqueritos` respondem 404; o admin mostra os
     * inquéritos «por activar». `on` — só depois de aplicar
     * supabase/aplicar-0013.sql (ver docs/INQUERITOS.md).
     */
    SURVEYS: z.enum(['off', 'on']).default('off'),
    /**
     * Deriva o token de cada link (HMAC do id do link). A base guarda só o
     * SHA-256 do token; é este segredo que permite voltar a mostrar o link à
     * equipa. Trocá-lo invalida TODOS os links já partilhados.
     */
    SURVEY_LINK_SECRET: z.string().min(32, 'deve ter pelo menos 32 caracteres').optional(),

    // ── AGORAMOZ News (jornal) ──────────────────────────────────────────────
    /**
     * `off` — `/news` continua a ser a ferramenta de análise pública de hoje.
     * `on` — `/news` passa a jornal (artigos publicados pela equipa, gostos,
     * partilhas e o outdoor de anúncios) e a análise fica só no /admin. Só
     * depois de aplicar supabase/aplicar-0015.sql (ver docs/NEWS.md).
     */
    NEWS_BLOG: z.enum(['off', 'on']).default('off'),

    // ── Importar inquérito de texto com IA (Kimi, Moonshot AI) ───────────────
    /**
     * `off` — «Colar e transformar» usa só o analisador local (sem rede).
     * `kimi` — usa o Kimi e cai para o local se falhar.
     *
     * Nenhuma destas variáveis pode partir o site: um valor inválido cai para
     * o seguro (`.catch`) e a importação diz «IA indisponível». Ao contrário de
     * SURVEYS ou NEWS_ENGINE, isto é uma ajuda ao admin, não um caminho público.
     */
    SURVEY_AI: z.enum(['off', 'kimi']).default('off').catch('off'),
    /**
     * Análise profunda ZABATAINA 3000 no News (lib/news/profunda.ts): `kimi`
     * usa a mesma KIMI_API_KEY. `off` (omissão) — não há camada profunda, e
     * nada a substitui. Um valor inválido cai para `off`.
     */
    NEWS_ANALISE_PROFUNDA: z.enum(['off', 'kimi']).default('off').catch('off'),
    /** Chave da plataforma Kimi. Sensível: só na Vercel, nunca no Git nem no chat. */
    KIMI_API_KEY: z.string().min(20).optional().catch(undefined),
    KIMI_MODEL: z
      .string()
      .regex(/^[a-z0-9][a-z0-9.\-]{1,63}$/)
      .default('kimi-k2.6')
      .catch('kimi-k2.6'),
    /**
     * Lista fechada: a chave só pode ir para a Moonshot (internacional ou
     * China). Qualquer outro valor volta ao internacional — nunca a chave para
     * um host escolhido por configuração.
     */
    KIMI_BASE_URL: z
      .enum(['https://api.moonshot.ai/v1', 'https://api.moonshot.cn/v1'])
      .default('https://api.moonshot.ai/v1')
      .catch('https://api.moonshot.ai/v1'),

    // ── Mesa de especialistas (app Lovable dos 56 agentes) ──────────────────
    /**
     * Motor opcional da Central de agentes (docs/AGENTES-STUDIO.md). Com URL e
     * chave, as perguntas aos agentes vão para a Mesa; sem elas, vão para o
     * Kimi. Só https; a chave fica no servidor. Um valor inválido desliga a Mesa.
     */
    AGENTES_STUDIO_URL: z
      .string()
      .url()
      .refine((v) => v.startsWith('https://') && !new URL(v).username && !new URL(v).search, 'deve ser https, sem credenciais nem parâmetros')
      .optional()
      .catch(undefined),
    AGENTES_STUDIO_CHAVE: z.string().min(16).optional().catch(undefined),
    /**
     * Motor dos agentes ZABATAINA (Mapa AEOS, Central e todas as áreas).
     * `auto`: a Mesa, se existir, senão o Kimi. `nvidia`: a API da NVIDIA com
     * NVIDIA_API_KEY e NVIDIA_MODEL (as mesmas das propostas); se falhar e
     * houver Kimi, responde o Kimi e avisa-se.
     */
    AGENTES_ENGINE: z.enum(['auto', 'nvidia']).default('auto').catch('auto'),
    /**
     * n8n das automações dos agentes (docs/ORQUESTRA.md). Sem os dois, a
     * consola trabalha em modo simulado e entrega o JSON para importar.
     */
    N8N_BASE_URL: z
      .string()
      .refine((v) => /^https:\/\/[^/@?#]+(\/[^?#]*)?$/.test(v), 'deve ser https, sem credenciais nem parâmetros')
      .optional()
      .catch(undefined),
    N8N_API_KEY: z.string().min(20).optional().catch(undefined),
    /** Segredo que o n8n manda no cabeçalho `x-agoramoz-n8n` ao chamar /api/orquestra/agente. */
    N8N_WEBHOOK_SECRET: z.string().min(32).optional().catch(undefined),

    // ── Made In Mindset (/matrix): contas públicas (MATRIX-10) ──────────────
    /**
     * `on` abre a criação de contas, a entrada e o painel em /matrix/app.
     * Exige a migração 0035, `SUPABASE_URL`, `SUPABASE_ANON_KEY`,
     * `SUPABASE_SERVICE_ROLE_KEY` e `RESEND_API_KEY` (o e-mail de confirmação
     * sai pela Resend, não pelo Supabase). `off` mostra «em breve». Ver docs/MATRIX.md.
     */
    MATRIX_CONTAS: z.enum(['off', 'on']).default('off').catch('off'),
    /** Segredo que a Vercel Cron manda em `Authorization: Bearer` (lembretes do Made In Mindset). */
    CRON_SECRET: z.string().min(32).optional().catch(undefined),
    // ── E-mail ao lead depois do diagnóstico (Resend) ───────────────────────
    /**
     * `off` — nada é enviado (o diagnóstico continua a gravar-se como sempre).
     * `on` — depois de gravar uma submissão NOVA, envia à pessoa o
     * «Enquadramento preliminar» em PDF. Sem `RESEND_API_KEY`, não envia e
     * regista o motivo. Nenhuma destas variáveis pode partir o formulário: um
     * valor inválido cai para o seguro (`.catch`). Ver docs/EMAIL.md.
     */
    EMAIL_LEADS: z.enum(['off', 'on']).default('off').catch('off'),
    /** Chave da Resend. Sensível: só na Vercel, nunca no Git nem no chat. */
    RESEND_API_KEY: z.string().min(10).optional().catch(undefined),
    /** Remetente. O domínio tem de estar verificado na Resend (SPF e DKIM). */
    EMAIL_FROM: z
      .string()
      .regex(/^[^<>@\s][^<>@]*<[^<>@\s]+@[^<>@\s]+\.[^<>@\s]+>$|^[^<>@\s]+@[^<>@\s]+\.[^<>@\s]+$/)
      .default('AGORAMOZ <comercial@agoramoz.com>')
      .catch('AGORAMOZ <comercial@agoramoz.com>'),
    EMAIL_REPLY_TO: z.string().email().default('comercial@agoramoz.com').catch('comercial@agoramoz.com'),
    /** Cópia oculta para a equipa (opcional). */
    EMAIL_BCC_INTERNO: z.string().email().optional().catch(undefined),
    // ── Alerta interno por pedido novo (T02) ───────────────────────────────
    /** `on` avisa a equipa por e-mail e WhatsApp a cada pedido novo. Ver lib/alertas/lead.ts. */
    ALERTA_LEADS: z.enum(['off', 'on']).default('off').catch('off'),
    ALERTA_EMAIL_PARA: z.string().email().default('comercial@agoramoz.com').catch('comercial@agoramoz.com'),
    /** Token permanente da WhatsApp Cloud API (Meta). Sensível: só na Vercel. */
    WHATSAPP_CLOUD_TOKEN: z.string().min(20).optional().catch(undefined),
    /** ID do número de envio na WhatsApp Cloud API. Não é segredo. */
    WHATSAPP_PHONE_NUMBER_ID: z
      .string()
      .regex(/^\d{6,20}$/)
      .optional()
      .catch(undefined),
    /** Número que recebe o alerta, em formato internacional (ex.: 258…). */
    ALERTA_WHATSAPP_PARA: z
      .string()
      .regex(/^\+?\d{8,15}$/)
      .optional()
      .catch(undefined),
    /** Nome do modelo aprovado na Meta, com 4 variáveis: empresa, setor, país, ligação. */
    ALERTA_WHATSAPP_MODELO: z
      .string()
      .regex(/^[a-z0-9_]{1,512}$/)
      .default('novo_pedido')
      .catch('novo_pedido'),
    ALERTA_WHATSAPP_LINGUA: z
      .string()
      .regex(/^[a-z]{2}(_[A-Z]{2})?$/)
      .default('pt_PT')
      .catch('pt_PT'),
    /**
     * Assina o link «Descarregar o enquadramento (PDF)» do fim do diagnóstico
     * (lib/email/link-pdf.ts). Sensível. Sem ele (ou curto de mais), o botão não
     * aparece e nada mais muda.
     */
    ENQUADRAMENTO_LINK_SECRET: z.string().min(32).optional().catch(undefined),
    /**
     * Assina o link partilhável do documento do Cívico (lib/civico/link-documento.ts).
     * Sensível. Sem ele, a partilha por link fica escondida; o PDF por ficheiro continua.
     */
    CIVICO_LINK_SECRET: z.string().min(32).optional().catch(undefined),
    /**
     * Chave AES-256-GCM dos dados pessoais dos contactos (lib/seguranca/cifra.ts).
     * 32 bytes em base64: `openssl rand -base64 32`. Sensível. **Perdê-la é perder
     * os dados cifrados**: guardar uma cópia fora da Vercel. Sem ela, nada se cifra.
     */
    CRM_CIFRA_CHAVE: z
      .string()
      .regex(/^[A-Za-z0-9+/]{43}=$/, 'deve ser 32 bytes em base64 (openssl rand -base64 32)')
      .optional(),
    // ── Loja (Skills Store) ─────────────────────────────────────────────────
    /** `off` esconde o botão de compra; o catálogo continua visível. */
    LOJA: z.enum(['off', 'on']).default('off').catch('off'),
    /** `sandbox` até haver aprovação explícita para `live`. */
    PAYPAL_ENV: z.enum(['sandbox', 'live']).default('sandbox').catch('sandbox'),
    PAYPAL_CLIENT_ID: z.string().min(10).optional().catch(undefined),
    /** Sensível: só na Vercel, nunca no Git nem no chat. */
    PAYPAL_CLIENT_SECRET: z.string().min(32).optional().catch(undefined),
    /** ID do webhook criado no painel do PayPal (verificação da assinatura). */
    PAYPAL_WEBHOOK_ID: z.string().min(5).optional().catch(undefined),
    /** Bucket privado do Supabase Storage com os ficheiros das skills. */
    LOJA_BUCKET: z.string().min(3).default('skills-entrega').catch('skills-entrega'),
  })
  .superRefine((env, ctx) => {
    if (env.DIAGNOSTIC_PERSISTENCE !== 'required') return;

    for (const nome of ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'] as const) {
      if (!env[nome]) {
        ctx.addIssue({
          code: 'custom',
          path: [nome],
          message: 'é obrigatória quando DIAGNOSTIC_PERSISTENCE=required',
        });
      }
    }
  })
  .superRefine((env, ctx) => {
    if (env.NEWS_ENGINE !== 'lovable') return;

    for (const nome of ['LOVABLE_NEWS_FUNCTION_URL', 'LOVABLE_NEWS_API_KEY'] as const) {
      if (!env[nome]) {
        ctx.addIssue({ code: 'custom', path: [nome], message: 'é obrigatória quando NEWS_ENGINE=lovable' });
      }
    }
  })
  .superRefine((env, ctx) => {
    if (env.CURSOS_ENGINE !== 'zabaedu') return;
    for (const nome of ['ZABAEDU_FUNCTION_URL', 'ZABAEDU_CHAVE'] as const) {
      if (!env[nome]) ctx.addIssue({ code: 'custom', path: [nome], message: 'é obrigatória quando CURSOS_ENGINE=zabaedu' });
    }
  })
  .superRefine((env, ctx) => {
    if (env.CIVICO_ENGINE !== 'lovable') return;
    if (!env.LOVABLE_CIVICO_URL) {
      ctx.addIssue({ code: 'custom', path: ['LOVABLE_CIVICO_URL'], message: 'é obrigatória quando CIVICO_ENGINE=lovable' });
    }
  })
  .superRefine((env, ctx) => {
    // Medição ligada sem base: cada evento seria deitado fora sem ninguém saber.
    if (env.ANALYTICS_PERSISTENCE !== 'on') return;
    for (const nome of ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'] as const) {
      if (!env[nome]) {
        ctx.addIssue({ code: 'custom', path: [nome], message: 'é obrigatória quando ANALYTICS_PERSISTENCE=on' });
      }
    }
  })
  .superRefine((env, ctx) => {
    if (env.SCHEDULING !== 'cal') return;

    // Sem base não há onde ligar a marcação à oportunidade: o webhook
    // aceitaria entregas para as deitar fora.
    for (const nome of ['CAL_LINK', 'CAL_WEBHOOK_SECRET', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'] as const) {
      if (!env[nome]) {
        ctx.addIssue({ code: 'custom', path: [nome], message: 'é obrigatória quando SCHEDULING=cal' });
      }
    }
  })
  .superRefine((env, ctx) => {
    if (env.ERP_PROVIDER !== 'http') return;
    for (const nome of ['ERP_URL', 'ERP_API_KEY'] as const) {
      if (!env[nome]) ctx.addIssue({ code: 'custom', path: [nome], message: 'é obrigatória quando ERP_PROVIDER=http' });
    }
  })
  .superRefine((env, ctx) => {
    if (env.NEWS_BLOG !== 'on') return;
    for (const nome of ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'] as const) {
      if (!env[nome]) ctx.addIssue({ code: 'custom', path: [nome], message: 'é obrigatória quando NEWS_BLOG=on' });
    }
  })
  .superRefine((env, ctx) => {
    if (env.SURVEYS !== 'on') return;
    for (const nome of ['SURVEY_LINK_SECRET', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'] as const) {
      if (!env[nome]) ctx.addIssue({ code: 'custom', path: [nome], message: 'é obrigatória quando SURVEYS=on' });
    }
  })
  .superRefine((env, ctx) => {
    if (env.ADMIN !== 'on') return;

    for (const nome of ['SUPABASE_URL', 'SUPABASE_ANON_KEY'] as const) {
      if (!env[nome]) {
        ctx.addIssue({ code: 'custom', path: [nome], message: 'é obrigatória quando ADMIN=on' });
      }
    }
  });

function format(error: z.ZodError): string {
  return error.issues.map((i) => `  ${i.path.join('.') || '(raiz)'}: ${i.message}`).join('\n');
}

function parse<T extends z.ZodType>(schema: T, source: unknown, scope: string): z.infer<T> {
  const result = schema.safeParse(source);
  if (result.success) return result.data;

  // Nomes e regras, nunca valores.
  throw new Error(`Configuração inválida (${scope}):\n${format(result.error)}`);
}

/**
 * Lida literalmente, campo a campo: o Next substitui `process.env.X` por texto
 * em tempo de build apenas quando o acesso é estático. `process.env[nome]` não
 * é substituído e devolveria `undefined` no browser.
 */
export const publicEnv = parse(
  publicSchema,
  {
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_MOTION_DEBUG: process.env.NEXT_PUBLIC_MOTION_DEBUG,
  },
  'pública',
);

let serverCache: z.infer<typeof serverSchema> | null = null;

/**
 * Acesso à configuração de servidor. É função e não constante de propósito: se
 * fosse avaliada no topo do módulo, qualquer import acidental a partir de um
 * componente de cliente arrastava-a para o bundle e rebentava no browser em
 * vez de rebentar na revisão.
 */
export function serverEnv(): z.infer<typeof serverSchema> {
  if (typeof window !== 'undefined') {
    throw new Error('serverEnv() foi chamada no browser. É configuração de servidor.');
  }
  serverCache ??= parse(
    serverSchema,
    {
      NODE_ENV: process.env.NODE_ENV,
      VERCEL_ENV: process.env.VERCEL_ENV,
      ANALYTICS_PERSISTENCE: process.env.ANALYTICS_PERSISTENCE,
      ANALYTICS_RATE_LIMIT_MAX: process.env.ANALYTICS_RATE_LIMIT_MAX,
      ANALYTICS_SALT: process.env.ANALYTICS_SALT,
      DIAGNOSTIC_RATE_LIMIT_MAX: process.env.DIAGNOSTIC_RATE_LIMIT_MAX,
      DIAGNOSTIC_RATE_LIMIT_WINDOW_MS: process.env.DIAGNOSTIC_RATE_LIMIT_WINDOW_MS,
      DIAGNOSTIC_MAX_BODY_BYTES: process.env.DIAGNOSTIC_MAX_BODY_BYTES,
      CSP_REPORT_ONLY: process.env.CSP_REPORT_ONLY,
      SUPABASE_URL: process.env.SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
      SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
      ADMIN: process.env.ADMIN,
      DIAGNOSTIC_PERSISTENCE: process.env.DIAGNOSTIC_PERSISTENCE,
      DIAGNOSTIC_QUESTIONNAIRE_SLUG: process.env.DIAGNOSTIC_QUESTIONNAIRE_SLUG,
      NEWS_ENGINE: process.env.NEWS_ENGINE,
      LOVABLE_NEWS_FUNCTION_URL: process.env.LOVABLE_NEWS_FUNCTION_URL,
      LOVABLE_NEWS_API_KEY: process.env.LOVABLE_NEWS_API_KEY,
      NEWS_RATE_LIMIT_MAX: process.env.NEWS_RATE_LIMIT_MAX,
      NEWS_RATE_LIMIT_WINDOW_MS: process.env.NEWS_RATE_LIMIT_WINDOW_MS,
      CIVICO_ENGINE: process.env.CIVICO_ENGINE,
      CURSOS_ENGINE: process.env.CURSOS_ENGINE,
      ZABAEDU_FUNCTION_URL: process.env.ZABAEDU_FUNCTION_URL,
      ZABAEDU_CHAVE: process.env.ZABAEDU_CHAVE,
      PROPOSTAS_ENGINE: process.env.PROPOSTAS_ENGINE,
      PROPOSTAS_FUNCTION_URL: process.env.PROPOSTAS_FUNCTION_URL,
      PROPOSTAS_CHAVE: process.env.PROPOSTAS_CHAVE,
      NVIDIA_API_KEY: process.env.NVIDIA_API_KEY,
      NVIDIA_MODEL: process.env.NVIDIA_MODEL,
      NVIDIA_BASE_URL: process.env.NVIDIA_BASE_URL,
      LOVABLE_CIVICO_URL: process.env.LOVABLE_CIVICO_URL,
      CIVICO_PERGUNTA_NO_FIM: process.env.CIVICO_PERGUNTA_NO_FIM,
      CIVICO_RATE_LIMIT_MAX: process.env.CIVICO_RATE_LIMIT_MAX,
      CIVICO_RATE_LIMIT_WINDOW_MS: process.env.CIVICO_RATE_LIMIT_WINDOW_MS,
      SCHEDULING: process.env.SCHEDULING,
      CAL_ORIGIN: process.env.CAL_ORIGIN,
      CAL_LINK: process.env.CAL_LINK,
      CAL_WEBHOOK_SECRET: process.env.CAL_WEBHOOK_SECRET,
      CAL_API_KEY: process.env.CAL_API_KEY,
      ERP_PROVIDER: process.env.ERP_PROVIDER,
      ERP_URL: process.env.ERP_URL,
      ERP_API_KEY: process.env.ERP_API_KEY,
      SURVEYS: process.env.SURVEYS,
      NEWS_BLOG: process.env.NEWS_BLOG,
      SURVEY_LINK_SECRET: process.env.SURVEY_LINK_SECRET,
      SURVEY_AI: process.env.SURVEY_AI,
      NEWS_ANALISE_PROFUNDA: process.env.NEWS_ANALISE_PROFUNDA,
      KIMI_API_KEY: process.env.KIMI_API_KEY,
      KIMI_MODEL: process.env.KIMI_MODEL,
      KIMI_BASE_URL: process.env.KIMI_BASE_URL,
      AGENTES_STUDIO_URL: process.env.AGENTES_STUDIO_URL,
      AGENTES_STUDIO_CHAVE: process.env.AGENTES_STUDIO_CHAVE,
      AGENTES_ENGINE: process.env.AGENTES_ENGINE,
      N8N_BASE_URL: process.env.N8N_BASE_URL,
      N8N_API_KEY: process.env.N8N_API_KEY,
      N8N_WEBHOOK_SECRET: process.env.N8N_WEBHOOK_SECRET,
      EMAIL_LEADS: process.env.EMAIL_LEADS,
      MATRIX_CONTAS: process.env.MATRIX_CONTAS,
      CRON_SECRET: process.env.CRON_SECRET,
      ALERTA_LEADS: process.env.ALERTA_LEADS,
      ALERTA_EMAIL_PARA: process.env.ALERTA_EMAIL_PARA,
      WHATSAPP_CLOUD_TOKEN: process.env.WHATSAPP_CLOUD_TOKEN,
      WHATSAPP_PHONE_NUMBER_ID: process.env.WHATSAPP_PHONE_NUMBER_ID,
      ALERTA_WHATSAPP_PARA: process.env.ALERTA_WHATSAPP_PARA,
      ALERTA_WHATSAPP_MODELO: process.env.ALERTA_WHATSAPP_MODELO,
      ALERTA_WHATSAPP_LINGUA: process.env.ALERTA_WHATSAPP_LINGUA,
      // A chave foi guardada na Vercel com o nome «Resend»; aceitam-se os dois.
      RESEND_API_KEY: process.env.RESEND_API_KEY ?? process.env.Resend,
      EMAIL_FROM: process.env.EMAIL_FROM,
      EMAIL_REPLY_TO: process.env.EMAIL_REPLY_TO,
      EMAIL_BCC_INTERNO: process.env.EMAIL_BCC_INTERNO,
      ENQUADRAMENTO_LINK_SECRET: process.env.ENQUADRAMENTO_LINK_SECRET,
      CIVICO_LINK_SECRET: process.env.CIVICO_LINK_SECRET,
      CRM_CIFRA_CHAVE: process.env.CRM_CIFRA_CHAVE,
    },
    'servidor',
  );
  return serverCache;
}

/** Só para testes: força a próxima chamada a reler o ambiente. */
export function resetServerEnvCache(): void {
  serverCache = null;
}
