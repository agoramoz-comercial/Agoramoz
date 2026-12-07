# Orquestra dos agentes (subagentes + n8n)

Em `/admin/agentes` (Workspace dos agentes), um **agente líder** divide um objectivo em **subagentes**. Cada subagente é uma tarefa concreta entregue a um dos 56 agentes (ZABATAINA, CODEFORGE, WIE-X), com entrega e dependências. Quando serve, o subagente liga-se a uma **automação n8n pronta**.

Os agentes propõem e uma pessoa decide. Nada corre sozinho.

## Como funciona

1. **Planear** (`planearOrquestracao`, administração e comercial).
   - O líder (por omissão AG-01, Master Orchestrator) responde pelo motor NVIDIA, num formato fixo.
   - O código confere o plano (`lib/orquestra/plano.ts`):
     - os agentes existem;
     - as automações estão no catálogo;
     - só há dependências de subagentes anteriores, por isso não há ciclos;
     - há no máximo 6 subagentes.
   - O que não passa é retirado, com aviso.
2. **Registar.** Cada subagente fica como *tarefa interna* do agente que a recebe e aparece em «Tarefas dos agentes» e no histórico da Central.
3. **Ver o fluxo.** O plano aparece como um fluxo: objectivo → líder → subagentes por nível → automações.
4. **Ligar uma automação** (`prepararAutomacao`, só administradores).
   - Com o n8n ligado, cria o fluxo pela API, **sempre inactivo**.
   - Sem n8n, descarrega o JSON para importar (Workflows → Import from file).

## Automações prontas (`lib/orquestra/catalogo.ts`)

| Automação | Quando corre | Agente (com) | Classe |
|---|---|---|---|
| Triagem de lead novo | evento | AG-06 (AG-03, AG-15) | Interna |
| Alerta de lead quente | evento | AG-15 (AG-06, AG-17) | Envia para fora |
| Seguimento de proposta (D+3) | dias úteis 09:00 | AG-15 (AG-16, AG-02) | Envia para fora |
| Relatório semanal da direcção | segundas 08:00 | AG-01 (AG-02, AG-19) | Só leitura |
| Radar de notícias do mercado | diário 07:30 | AG-04 (AG-05, AG-14, AG-22) | Envia para fora |
| Lembrete de factura vencida | ter. e qui. 10:00 | AG-07 (AG-15, AG-21) | Dinheiro |
| Verificação diária do site | diário 06:00 | CF18 (CF19, CF01) | Só leitura |
| Preparação de reunião | evento | AG-03 (AG-06, AG-15) | Interna |

Cada fluxo segue o caminho **Gatilho → Agente (HTTP para `/api/orquestra/agente`) → Aprovação humana → Acção**.

- O nó «Aprovação humana» é um *Wait* do n8n, retomado por webhook.
- Todas as classes têm esse nó, excepto «Só leitura».
- O nó «Acção» vem vazio (*No Op*), para ligar ao canal real no n8n: WhatsApp, e-mail, publicação.

## Ligar o n8n

1. **Gerar o segredo.** No seu computador, corra `openssl rand -hex 32`.
2. **Configurar a Vercel.** Em Settings → Environment Variables (Production):

   | Variável | Valor |
   |---|---|
   | `N8N_BASE_URL` | `https://<o-seu-n8n>` (https, sem barra final) |
   | `N8N_API_KEY` | a chave da API do n8n (Settings → n8n API), tipo *Sensitive* |
   | `N8N_WEBHOOK_SECRET` | o segredo do passo 1, tipo *Sensitive* |

3. **Criar a credencial no n8n.** Em Credentials → *Header Auth*, crie uma credencial com o nome do cabeçalho `x-agoramoz-n8n` e o valor do segredo. Escolha-a no nó «Agente» de cada fluxo.
4. **Publicar e ligar.** Publique de novo, e em «Automações n8n prontas» carregue em «Criar no n8n». O fluxo é criado inactivo: active-o no n8n depois de o rever.

Sem `N8N_WEBHOOK_SECRET`, a rota `/api/orquestra/agente` responde 404.

A rota só aceita o agente da própria automação. Tira os dados pessoais do contexto e não grava nem envia nada: só responde.

## Dashboard geral

O topo de `/admin` (Hoje) é uma linha do tempo da semana:

- os sinais do dia: atrasadas, para hoje, sem dono, reuniões;
- os separadores das áreas;
- um dia por coluna, com as reuniões e as próximas acções (dia civil de Maputo);
- o que está atrasado aparece na coluna de hoje;
- em baixo, a doca com o funil dos últimos 30 dias.

## Testes e pré-visualização

```bash
pnpm vitest run lib/orquestra
```

A pré-visualização com dados de EXEMPLO está em `/qa/orquestra`. Só existe com `ADMIN_PREVIEW=on` e fora da Vercel.
