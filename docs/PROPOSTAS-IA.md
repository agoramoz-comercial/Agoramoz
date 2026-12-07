# Propostas com IA (AGORAMOZ Proposal Engine)

Em `/admin/propostas`, o botão **Criar com IA** abre `/admin/propostas/ia`. A equipa dá o mínimo e a IA escreve a proposta inteira, que abre no editor de sempre para rever, guardar (0020) e descarregar o PDF editorial.

- **O que a equipa dá:** a empresa, o website, o contacto, o país, a moeda, «o que o cliente precisa» (duas frases ou as notas da reunião) e o preço.
- **O que a IA faz:**
  - lê o website (página inicial e até 5 páginas internas);
  - escreve o diagnóstico e os custos ocultos;
  - monta a Grand Slam Offer (sonho, probabilidade, tempo, esforço, stack, bónus, garantia);
  - propõe as fases, as condições, os riscos, os próximos passos e os benefícios para o ROI;
  - lista as perguntas que faltam fazer ao cliente;
  - dá uma probabilidade de fecho, com as 3 melhorias a fazer antes de enviar.

O motor é a app Base44 **AGORAMOZ Proposal Engine** (`agoramoze-proposal-prime.base44.app`), através de uma função de backend. A app só reencaminha o pedido para a IA dela. A leitura do site, a verificação e as contas ficam em `lib/propostas/ia`.

## O que a IA não pode fazer (o código impede)

| Regra | Como |
|---|---|
| Preços só da equipa | A IA dá o peso de cada fase; o valor é o investimento × peso, com a soma exacta. Sem investimento, a proposta sai sem preços e com aviso. As opções Essencial e Completa só têm preço se a equipa o deu. |
| Margem | O custo interno reparte-se pelas fases da mesma forma e nunca vai para o papel. |
| Factos com fonte | Cada afirmação «Verificado» tem de citar uma frase que esteja mesmo numa página lida, ou nas notas da equipa. Se não estiver, passa a «Citação não encontrada» e há aviso. |
| ROI calculado aqui | A IA propõe benefícios anuais por cenário, com a fórmula e a etiqueta (estimativa ou pressuposto). O ROI e o payback são calculados aqui, e a carta só mostra o cenário conservador. |
| Sem provas inventadas | Se o texto falar de casos de sucesso ou de depoimentos, há aviso. |
| Leitura segura do site | Só https público, redireccionamentos reconferidos, só o mesmo domínio, no máximo 1,5 MB e 10 s por página. |

O dossier (diagnóstico, oferta, ROI, fontes, perguntas e probabilidade) aparece por cima do editor e **não vai para o papel**. Não é gravado: o que fica na base é a proposta, quando a equipa a guarda.

## Ligar o motor

Há dois motores. Escolhe-se com `PROPOSTAS_ENGINE`; as regras acima valem para os dois.

### Opção A: API da NVIDIA (build.nvidia.com)

1. Em build.nvidia.com, entre na conta e crie uma chave de API (começa por `nvapi-`). Não a cole no chat nem no Git.
2. **Vercel → projecto agoramoz → Settings → Environment Variables (Production)**:

   | Variável | Valor |
   | --- | --- |
   | `PROPOSTAS_ENGINE` | `nvidia` |
   | `NVIDIA_API_KEY` | a chave (tipo *Sensitive*) |
   | `NVIDIA_MODEL` | opcional; por omissão `nvidia/nemotron-3.5-super-vl-120b-a12b` |

3. Publique de novo e gere uma proposta de teste em `/admin/propostas/ia`.

Modelo: medido em Dezembro de 2026 com uma proposta completa (site com 6 páginas), o `nvidia/nemotron-3.5-super-vl-120b-a12b` gerou-a em 93 s, à primeira. O `moonshotai/kimi-k3.1-pro` escreve a cerca de 15 tokens/s no plano gratuito e passa dos 300 s que a função tem na Vercel; e a fila dele responde muitas vezes 503 («Overloaded»), que o adaptador repete até 4 vezes. Os modelos retirados da NVIDIA respondem 410: nesse caso, mude `NVIDIA_MODEL`.

As chaves gratuitas da build.nvidia.com têm limites de pedidos e de créditos e são pensadas para experimentar: confirme nos termos da sua conta se servem para uso com clientes. Os erros 401, 402 e 429 da NVIDIA aparecem como «chave recusada», «sem créditos» e «limite de pedidos».

### Opção B: app Base44 (AGORAMOZ Proposal Engine)

Precisa do plano Builder no Base44 (funções de backend).

1. **Gerar um segredo** no seu computador: `openssl rand -hex 24`. O valor é o mesmo nos dois lados e nunca vai para o chat nem para o Git.
2. **Base44 → app AGORAMOZ Proposal Engine → Settings → Secrets**: crie `AGORAMOZ_CHAVE` com o segredo.
3. **Base44 → Code → Functions**: crie a função `agoramoz_llm` exactamente com este código:

```ts
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Motor das propostas AGORAMOZ: confere o segredo partilhado e reencaminha o
// pedido para a IA da app. Não decide nada — o agoramoz.com verifica tudo.
Deno.serve(async (req) => {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });
  const esperado = Deno.env.get('AGORAMOZ_CHAVE');
  if (!esperado || req.headers.get('x-agoramoz-chave') !== esperado) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { prompt, schema } = await req.json();
  if (typeof prompt !== 'string' || !prompt || prompt.length > 200000 || typeof schema !== 'object') {
    return Response.json({ error: 'Bad request' }, { status: 400 });
  }
  const base44 = createClientFromRequest(req);
  const resultado = await base44.asServiceRole.integrations.Core.InvokeLLM({ prompt, response_json_schema: schema });
  return Response.json(resultado);
});
```

4. Publique a função. O endereço fica `https://agoramoze-proposal-prime.base44.app/functions/agoramoz_llm`.
5. **Vercel → projecto agoramoz → Settings → Environment Variables (Production)**:

   | Variável | Valor |
   | --- | --- |
   | `PROPOSTAS_ENGINE` | `base44` |
   | `PROPOSTAS_FUNCTION_URL` | `https://agoramoze-proposal-prime.base44.app/functions/agoramoz_llm` |
   | `PROPOSTAS_CHAVE` | o segredo do passo 1 (tipo *Sensitive*) |

6. Publique de novo. Em `/admin/propostas/ia`, o aviso «motor ainda não está ligado» desaparece.

Para desligar: `PROPOSTAS_ENGINE=off` e publicar de novo. O resto da consola não muda.

## Erros

| Mensagem | Causa provável |
|---|---|
| «O motor recusou o pedido» | NVIDIA: `NVIDIA_API_KEY` errada ou revogada. Base44: `PROPOSTAS_CHAVE` (Vercel) ≠ `AGORAMOZ_CHAVE` (Base44) |
| HTTP 404 | A função `agoramoz_llm` não existe ou não está publicada |
| HTTP 429 | Limite ou créditos de IA no Base44 |
| «fora do formato esperado» | A IA respondeu duas vezes sem cumprir o esquema; tente de novo |

## Testes

```bash
pnpm vitest run lib/propostas/ia
```

## Os agentes ZABATAINA na mesma chave

Com `AGENTES_ENGINE=nvidia` na Vercel, os agentes do Mapa AEOS, da Central e das áreas respondem pela NVIDIA, com a mesma `NVIDIA_API_KEY` e o mesmo `NVIDIA_MODEL`. As regras, o formato e a aprovação das acções não mudam. Se a NVIDIA falhar e houver `KIMI_API_KEY`, responde o Kimi e o ecrã avisa. Medido: uma pergunta ao AG-01 em 8 s. `AGENTES_ENGINE=auto` (ou apagar a variável) volta à Mesa ou ao Kimi.
