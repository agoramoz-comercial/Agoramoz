-- 0028 — Propostas vindas de automações (n8n) não têm utilizador.
-- A 0024 exigia criado_por = auth.uid(); com a service role isso é nulo e o
-- insert falhava. Nulo passa a significar «proposta de automação». A decisão
-- humana continua obrigatória e fica em decidido_por.
alter table public.agentes_accoes alter column criado_por drop not null;

comment on column public.agentes_accoes.criado_por is
  'Utilizador que registou a proposta; nulo quando veio de uma automação (n8n).';
