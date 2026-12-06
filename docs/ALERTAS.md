# Alerta à equipa por pedido novo (T02)

Cada pedido de diagnóstico **novo** gravado com sucesso avisa a equipa por e-mail e por WhatsApp. O código está em `lib/alertas/lead.ts` e é chamado pela rota `app/api/diagnostico/route.ts` depois da resposta ao browser (`after()`). Por isso o alerta nunca atrasa nem faz falhar o formulário.

- Um pedido repetido não volta a alertar.
- Uma falha ao gravar não alerta: o cliente recebe o 503.
- Se um canal falhar, o outro é enviado na mesma.
- Os logs (`alerta.lead`) registam o canal, o estado e a duração, nunca o nome, o e-mail, o telefone ou a empresa.

## Variáveis (Vercel, produção)

| Variável | Valor | Segredo? |
|---|---|---|
| `ALERTA_LEADS` | `on` liga; `off` (por omissão) desliga tudo | Não |
| `ALERTA_EMAIL_PARA` | Por omissão `comercial@agoramoz.com` | Não |
| `RESEND_API_KEY` (ou `Resend`) | A mesma chave do enquadramento | **Sim** |
| `WHATSAPP_CLOUD_TOKEN` | Token permanente da WhatsApp Cloud API | **Sim** |
| `WHATSAPP_PHONE_NUMBER_ID` | ID do número de envio na Meta | Não |
| `ALERTA_WHATSAPP_PARA` | Número que recebe o alerta, ex.: `258841234567` | Não |
| `ALERTA_WHATSAPP_MODELO` | Por omissão `novo_pedido` | Não |
| `ALERTA_WHATSAPP_LINGUA` | Por omissão `pt_PT` | Não |

Sem as três variáveis do WhatsApp, só o e-mail é enviado e o log regista `WhatsApp Cloud API por configurar`.

## E-mail

O e-mail vai para `ALERTA_EMAIL_PARA`, com `reply_to` igual ao endereço do cliente: responder ao e-mail é responder ao cliente. Contém:

- o resumo do pedido;
- a ligação para o pedido na consola;
- uma ligação «Responder no WhatsApp» com uma mensagem já escrita para o cliente.

A chave de idempotência `alerta/<diagnóstico>` impede envios repetidos.

## WhatsApp: o que o fundador tem de fazer na Meta

O WhatsApp só entrega mensagens iniciadas pela empresa com um **modelo aprovado**.

1. Em business.facebook.com, crie uma conta WhatsApp Business e registe o número de envio. Tem de ser um número diferente do que recebe o alerta.
2. Em WhatsApp Manager → Modelos de mensagem, crie o modelo `novo_pedido` na categoria **Utilidade**, em português (Portugal), com este corpo:

   > Novo pedido de diagnóstico: {{1}}, setor {{2}}, país {{3}}. Abrir na consola: {{4}}

3. Crie um utilizador de sistema com a permissão `whatsapp_business_messaging` e gere um token permanente.
4. Guarde na Vercel o `WHATSAPP_CLOUD_TOKEN` (como segredo), o `WHATSAPP_PHONE_NUMBER_ID` e o `ALERTA_WHATSAPP_PARA`. Depois publique de novo.

O modelo leva só a empresa, o setor, o país e a ligação da consola. O nome, o e-mail e o telefone do cliente não passam pela Meta.

## Rollback

Na Vercel, ponha `ALERTA_LEADS=off` e publique de novo. O formulário continua igual.
