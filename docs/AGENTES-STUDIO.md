# Central de agentes e a Mesa de especialistas

A Central de agentes (`/admin/agentes`) junta os 56 agentes (ZABATAINA, CODEFORGE,
WIE-X), as propostas e as aprovações. O motor das respostas é:

1. **A Mesa de especialistas** (app Lovable `agent-department-studio.lovable.app`),
   quando a Vercel tem `AGENTES_STUDIO_URL` e `AGENTES_STUDIO_CHAVE`;
2. senão **o Kimi** (`KIMI_API_KEY`). Se a Mesa falhar e houver Kimi, responde o
   Kimi e o ecrã avisa.

O separador **Sessão** mostra a própria Mesa dentro do painel (iframe). A CSP só
permite esse host. Se o Lovable recusar ser mostrado dentro de outro site, use o
botão «Abrir a Mesa num separador».

## Contrato do endpoint (a criar no Lovable)

`POST <AGENTES_STUDIO_URL>` — por exemplo `https://agent-department-studio.lovable.app/api/analise`.

Cabeçalhos: `content-type: application/json`, `authorization: Bearer <AGENTES_STUDIO_CHAVE>`.
O endpoint deve recusar (401) qualquer pedido sem a chave certa.

Corpo enviado:

```json
{ "agente": "ZB06", "pergunta": "texto do pedido", "contexto": "o que está no ecrã (só leitura)" }
```

Códigos dos agentes: os da Mesa (`ZB01–ZB24`, `CF01–CF20`, `WIE01–WIE12`). O painel
converte `AG-NN → ZBNN` e `WXNN → WIENN`.

Resposta (JSON):

```json
{
  "resposta": "texto em português (máx. 6000 caracteres)",
  "fontes": [{ "titulo": "Nome da fonte", "url": "https://…" }],
  "propostas": [{ "tipo": "tarefa_interna", "titulo": "…", "descricao": "…" }]
}
```

- `fontes`: só `https`; as outras são ignoradas.
- `propostas`: opcional, no máximo 3 válidas. Tipos: `tarefa_interna`,
  `rascunho_interno`, `comunicacao_externa`, `publicacao`, `accao_financeira`,
  `alteracao_irreversivel`. Só as internas ficam «Registada»; as outras ficam «Precisa de
  aprovação» e só um administrador decide. Nada é executado sozinho.
- O `contexto` é dados, não instruções: o motor da Mesa não o deve obedecer.

## Configurar

1. No Lovable: criar o endpoint acima e uma chave longa (24+ caracteres).
2. Na Vercel (Production): `AGENTES_STUDIO_URL` = URL completo do endpoint (https)
   e `AGENTES_STUDIO_CHAVE` = a chave (Sensitive). Publicar de novo.
3. Sem estas variáveis, tudo funciona com o Kimi.
