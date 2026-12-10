# Made In Mindset (`/matrix`)

Página pública em `/matrix` e `/en/matrix` (Fase 0) e contas com painel em
`/matrix/app` (Fase 1: objetivos, tarefas e hábitos).

## O que existe

- **Página** (`components/matrix/PaginaMatrix.tsx`, textos em `content/matrix.ts`):
  autoavaliação de 10 dimensões guardada só no navegador.
- **Contas** (`lib/matrix/app/conta.ts`): criar conta com confirmação por e-mail,
  entrar, recuperar palavra-passe, sair, exportar dados (JSON) e apagar a conta.
- **Painel** (`app/(matrix)/matrix/app/page.tsx`, escritas em `lib/matrix/app/dados.ts`):
  missão de hoje, objetivos com estado e critério, tarefas ligadas a objetivos,
  hábitos com registo dos últimos 7 dias, próximos 7 dias por dia, revisão semanal
  (números calculados no servidor, texto da pessoa) e a descoberta: as 10 dimensões
  com prioridades guardadas na conta, aproveitando a avaliação feita na página
  pública neste navegador, e o primeiro passo de cada prioridade como tarefa.
- **Base** (`supabase/migrations/0035_matrix_vida.sql`): 4 tabelas `matrix_*`,
  RLS só para o dono (a equipa não vê), limites por pessoa, cascata ao apagar a conta.
  `0036_matrix_revisao.sql`: `matrix_avaliacoes` (notas validadas na base) e
  `matrix_revisoes` (uma por semana, a começar à segunda), com as mesmas regras.

## Dinheiro (Fase 2)

- `/matrix/app/dinheiro`. `0038_matrix_riqueza.sql`: contas manuais (activo ou dívida),
  movimentos só em contas de activo, orçamentos mensais por categoria e moeda, metas.
- Cêntimos inteiros, sempre com a moeda da conta: o património líquido é calculado por moeda
  e nunca se somam moedas diferentes (sem câmbio inventado). Sem ligação a bancos.
- Metas medidas pelo saldo de uma conta ligada (contado) ou por um valor declarado; a
  página diz qual. Lógica em `lib/matrix/app/riqueza.ts` (testada).

## Aprender (Fase 3)

- `/matrix/app/aprender`. `0039_matrix_aprender.sql`: materiais (livro, curso, idioma…),
  sessões de estudo e cartões de memória.
- Repetição espaçada SM-2 calculada no servidor (`lib/matrix/app/aprender.ts`, testada):
  o formulário só manda a nota (0, 3, 4, 5), nunca o intervalo.
- Ritmo necessário para acabar até à data, dias seguidos e minutos da semana: contagens.
- Fora desta versão: carregar documentos e análise por capítulos com IA (exige armazenamento
  de ficheiros e um motor de IA com custos e regras de privacidade por decidir).

## Vida e Life Partner (Fase 4)

- `/matrix/app/vida`. `0040_matrix_vida_partilhada.sql`: prática espiritual (tradição,
  horários, plano de leitura) e diário (gratidão, oração, reflexão), sempre privados.
- Life Partner: um convite de 12 caracteres, válido 7 dias, guardado só como hash sha256.
  Aceitar, criar e terminar a parceria passam por funções `security definer`; a pessoa só lê
  a própria linha em `matrix_parcerias`.
- O parceiro vê apenas os objetivos que cada um marca como partilhados, com o progresso das
  tarefas. Espiritualidade, diário, dinheiro e estudo nunca são partilhados.
- Fora desta versão: cálculo automático dos horários de oração (exige localização e tabelas
  astronómicas); os horários são escritos pela pessoa.

## Coach, análise e simulador (Fase 5)

- `/matrix/app/coach`, sem migração: lê o que a pessoa já registou, pela sessão dela (RLS).
- Coach explicável (`lib/matrix/app/inteligencia.ts`, testado): dez regras fixas, R01 a R10
  (tarefas atrasadas, objetivo sem próxima tarefa, data alvo perto, hábito abaixo de metade
  da meta, orçamento passado, défice do mês, fila de cartões, estudo parado, material
  atrasado, semana sem revisão). Cada conselho mostra a regra e os números que a ativaram.
  Não é um modelo de IA e não envia dados a ninguém.
- Análise: tarefas concluídas, cumprimento dos hábitos e minutos de estudo nas últimas
  8 semanas; receitas e despesas dos últimos 6 meses na moeda com mais movimentos.
- Simulador de poupança: juros compostos mensais, depósito no fim do mês, meses até à meta.
  Formulário GET, nada é guardado. Sem inflação nem impostos (dito na página).
- Fora desta versão: um coach com modelo de linguagem (exige decidir fornecedor, custos e
  regras de privacidade para dados pessoais).

## Aplicação instalável, offline e perfil (Fase 6)

- Manifesto próprio em `/matrix/manifest.webmanifest` (âmbito `/matrix/`, abre em
  `/matrix/app`, modo `standalone`); o resto do site continua com `/manifest.webmanifest`.
- Service worker `public/matrix-sw.js`, registado só em produção. Por privacidade **não guarda
  páginas da conta**: guarda apenas `/matrix/offline` e os estáticos com hash. Sem rede,
  qualquer navegação em `/matrix/` mostra a página offline.
- Perfil na secção Conta: nome, idioma (pt/en) e fuso horário, guardados nos dados da conta
  com a sessão da pessoa. O idioma muda a aplicação e os lembretes; o fuso decide «hoje».
- Fora desta versão: registar dados sem rede e sincronizar depois (exige fila local,
  resolução de conflitos e cifra no aparelho); outros idiomas além de pt e en.

## Lembretes por e-mail

- `0037_matrix_lembretes.sql`: `matrix_preferencias`, desligada por omissão. A pessoa só
  escreve os dois interruptores (privilégios por coluna); as datas de envio são do servidor.
- Cron diário da Vercel (`vercel.json`, 04:00 UTC) chama `/api/matrix/lembretes` com
  `Authorization: Bearer $CRON_SECRET`. Sem `CRON_SECRET`, a rota responde 401 e nada sai.
- Diário: só quando há tarefas para hoje ou hábitos. Semanal: ao domingo no fuso da pessoa.
- Cada e-mail leva um link assinado (HMAC) para `/matrix/cancelar` (um toque) e o cabeçalho
  `List-Unsubscribe` com POST num clique para `/api/matrix/cancelar`.

## Segurança

- Contas criadas aqui levam `app_metadata.publico = true`. O middleware devolve
  404 em `/admin` a estas contas; recuperar e apagar só funcionam para elas.
- E-mails de confirmação e recuperação saem pela Resend (o Supabase não tem SMTP
  próprio). O link abre uma página que pede um toque antes de gastar o token.
- Respostas iguais exista ou não a conta (criar, recuperar, entrar).
- Verificado em produção (só leitura, 2026-12-10): nenhuma tabela da equipa é
  legível por uma conta `authenticated` sem perfil; as vistas usam `security_invoker`.

## Activar em produção

1. Aplicar `0035` a `0039` (`matrix_*`) no projecto Supabase e correr
   `notify pgrst, 'reload schema';` para o PostgREST ver as tabelas novas.
   Definir `CRON_SECRET` (32+ caracteres) na Vercel para os lembretes.
2. Vercel → Environment Variables (Production): `MATRIX_CONTAS` = `on`.
   Já existem `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` e a chave Resend.
3. Publicar de novo e criar uma conta de teste com um e-mail próprio.

Desligar: `MATRIX_CONTAS=off` e publicar. As páginas mostram «em breve»; os dados ficam.

## Testar a RLS localmente

```
psql -f supabase/testes/stub-auth.sql
psql -f supabase/migrations/0035_matrix_vida.sql
psql -At -f supabase/testes/0035_matrix_rls.sql
psql -f supabase/migrations/0036_matrix_revisao.sql
psql -At -f supabase/testes/0036_matrix_rls.sql
# … e assim por diante até 0040 (cada migração seguida do seu teste)
```

## Limitações conhecidas

- Limites de tentativas em memória por instância (atrasam, não impedem); sem captcha.
- Sem MFA, Google, Apple, Microsoft nem passkeys ainda.
- O calendário é só a vista dos próximos 7 dias; não liga a Google ou Outlook.
