-- REL-01 — Cada resposta de agente fica guardada como relatório (conclusão, números,
-- gráfico, tabela, mapa e fontes), para ver, imprimir e partilhar na equipa.
create table if not exists public.agentes_relatorios (
  id uuid primary key default gen_random_uuid(),
  agente text not null check (char_length(agente) <= 10),
  alvo text check (char_length(alvo) <= 80),
  pergunta text not null check (char_length(pergunta) <= 1200),
  resposta text not null check (char_length(resposta) <= 4000),
  relatorio jsonb,
  fontes jsonb not null default '[]'::jsonb,
  motor text check (char_length(motor) <= 20),
  criado_por uuid references auth.users(id) on delete set null,
  criado_em timestamptz not null default now()
);
create index if not exists agentes_relatorios_data on public.agentes_relatorios (criado_em desc);
alter table public.agentes_relatorios enable row level security;
drop policy if exists agentes_relatorios_ler on public.agentes_relatorios;
create policy agentes_relatorios_ler on public.agentes_relatorios for select using (public.is_staff());
