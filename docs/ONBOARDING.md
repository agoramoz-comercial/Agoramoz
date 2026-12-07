# Onboarding da consola e acesso por papel

## Início (`/admin/inicio`)

Cada pessoa tem o seu início.

**Administração**
- A **visão geral do sistema**: o que está ligado e o que falta. Cobre o website, tráfego, CRM, propostas com IA, reuniões, agentes, n8n, alertas, News, inquéritos, cursos e ERP.
- Os primeiros passos de quem gere a consola.
- A **mesa comercial** da equipa toda.

**Comercial (colaboradores)**
- Os primeiros passos do trabalho dela: pipeline, próxima acção, contactos, proposta com IA, PDF e reuniões.
- A mesa comercial só com as oportunidades de que é dona, e as propostas e reuniões ligadas a elas.

O progresso dos passos fica no browser de cada pessoa. É uma conveniência: se se perder, recomeça do zero.

## Mesa comercial (`lib/crm/mesa.ts`)

- **Previsão ponderada:** valor × peso da fase (novo 10%, qualificação 25%, proposta 50%, negociação 75%). Os pesos são um **pressuposto** e o ecrã di-lo.
- **Taxa de ganho:** ganhas ÷ fechadas.
- **Propostas aceites:** aceites ÷ (aceites + recusadas).
- **Paradas:** sem actividade há mais de 14 dias.
- **Propostas à espera:** enviadas há 3 dias ou mais, com a data da última alteração.
- **Próximas acções** por data, e as reuniões dos próximos 7 dias.

## Acesso por papel (`lib/auth/ambito.ts`)

| Papel | Vê |
|---|---|
| admin | tudo |
| leitura | tudo, só a ler (como antes) |
| comercial | Início, Pipeline, Contactos, Organizações, Propostas, Agenda (reuniões) e a sua conta |

O âmbito é aplicado em três sítios:
- no **middleware**, em cada pedido a `/admin`, incluindo a navegação dentro da consola: um comercial que abra outra página vai para o Início;
- no **layout** do painel;
- na **navegação**: as entradas fora do âmbito não aparecem.

As escritas continuam a verificar o papel na base.

## Criar a conta de uma colaboradora

1. **Supabase → Authentication → Users → Add user.** Use o e-mail dela e uma palavra-passe **provisória**, com «Auto confirm» ligado.
2. **Supabase → SQL Editor.** Corra, trocando o e-mail e o nome:

   ```sql
   update auth.users
      set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"trocar_palavra_passe": true}'::jsonb
    where email = 'colaboradora@agoramoz.com';

   insert into public.profiles (id, display_name, role, active)
   select id, 'Nome da Colaboradora', 'comercial', true from auth.users where email = 'colaboradora@agoramoz.com'
   on conflict (id) do update set role = 'comercial', active = true, display_name = excluded.display_name;
   ```

3. **Primeiro acesso.** Ela entra em `/admin/entrar` e tem de escolher uma palavra-passe nova, com 12 caracteres ou mais. Depois cai no Início.
