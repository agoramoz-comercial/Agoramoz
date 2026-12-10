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
  hábitos com registo dos últimos 7 dias.
- **Base** (`supabase/migrations/0035_matrix_vida.sql`): 4 tabelas `matrix_*`,
  RLS só para o dono (a equipa não vê), limites por pessoa, cascata ao apagar a conta.

## Segurança

- Contas criadas aqui levam `app_metadata.publico = true`. O middleware devolve
  404 em `/admin` a estas contas; recuperar e apagar só funcionam para elas.
- E-mails de confirmação e recuperação saem pela Resend (o Supabase não tem SMTP
  próprio). O link abre uma página que pede um toque antes de gastar o token.
- Respostas iguais exista ou não a conta (criar, recuperar, entrar).
- Verificado em produção (só leitura, 2026-12-10): nenhuma tabela da equipa é
  legível por uma conta `authenticated` sem perfil; as vistas usam `security_invoker`.

## Activar em produção

1. Aplicar `supabase/migrations/0035_matrix_vida.sql` no projecto Supabase.
2. Vercel → Environment Variables (Production): `MATRIX_CONTAS` = `on`.
   Já existem `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` e a chave Resend.
3. Publicar de novo e criar uma conta de teste com um e-mail próprio.

Desligar: `MATRIX_CONTAS=off` e publicar. As páginas mostram «em breve»; os dados ficam.

## Testar a RLS localmente

```
psql -f supabase/testes/stub-auth.sql
psql -f supabase/migrations/0035_matrix_vida.sql
psql -At -f supabase/testes/0035_matrix_rls.sql
```

## Limitações conhecidas

- Limites de tentativas em memória por instância (atrasam, não impedem); sem captcha.
- Sem MFA, Google, Apple, Microsoft nem passkeys ainda.
- Sem notificações, calendário nem revisão semanal (resto da Fase 1).
