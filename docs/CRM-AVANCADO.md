# CRM avançado: o que os líderes têm, agora no AGORAMOZ

Comparação de 7/12/2026 com Salesforce, HubSpot, Zoho e Dynamics. Fechámos as lacunas assim:

| Lacuna | Onde | Como |
|---|---|---|
| Pontuação de leads | `lib/crm/prioridade.ts`, Início | 0–100 com o motivo de cada ponto: diagnóstico (até 30), fase (até 25), actividade (até 20, ou −15 se parada), próxima acção (+10 / −5), proposta (até 10), valor (+5). Quente ≥ 60, morno ≥ 35. Os pesos são um **pressuposto**: recalibrar quando houver 50+ oportunidades fechadas. |
| Sequências de follow-up | `lib/crm/prioridade.ts`, Início, automação `sequencia-follow-up` | Passos por fase, contados desde a última actividade, com o rascunho pronto a copiar. No n8n, o agente afina o rascunho e só se envia o que uma pessoa aprovar. |
| Enriquecimento | `lib/crm/enriquecer.ts`, página da organização | Lê o site público do domínio: nome, descrição, língua, redes, telefones e e-mails gerais (nunca de pessoas). Não grava nada. Só domínios públicos e no máximo 3 redireccionamentos. |
| Telemóvel | `app/manifest.ts` | Atalhos para Início, Pipeline e Reuniões ao instalar o site no telemóvel. |

Ainda por fazer: a sincronização de e-mail (Gmail/Outlook), que pede OAuth e aprovação do fundador.
