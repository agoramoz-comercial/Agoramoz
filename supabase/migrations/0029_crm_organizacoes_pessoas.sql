-- 0029 — CRM: organizações completas e pessoas com papel na compra.
--
-- Organizações: os dados públicos de uma empresa (website, telefone, email
-- geral, nº de colaboradores, morada, redes) e a ORIGEM de cada registo
-- (fonte + data), porque a regra é «só dados reais».
-- Pessoas (contacts): papel no processo de compra (decisor, influenciador…),
-- perfil profissional (LinkedIn, cifrado como o resto) e origem. O email passa
-- a ser opcional: um decisor encontrado numa fonte pública pode não ter email.

alter table public.organisations
  add column if not exists website text check (website is null or length(website) <= 300),
  add column if not exists telefone text check (telefone is null or length(telefone) <= 60),
  add column if not exists email_geral text check (email_geral is null or length(email_geral) <= 254),
  add column if not exists colaboradores integer check (colaboradores is null or colaboradores between 1 and 1000000),
  add column if not exists endereco text check (endereco is null or length(endereco) <= 300),
  add column if not exists cidade text check (cidade is null or length(cidade) <= 80),
  add column if not exists redes jsonb not null default '{}'::jsonb,
  add column if not exists fonte text check (fonte is null or length(fonte) <= 300),
  add column if not exists fonte_data date,
  add column if not exists notas text check (notas is null or length(notas) <= 2000);

alter table public.contacts
  add column if not exists papel text check (papel is null or papel in ('decisor', 'influenciador', 'utilizador', 'outro')),
  add column if not exists linkedin text check (linkedin is null or length(linkedin) <= 1200),
  add column if not exists fonte text check (fonte is null or length(fonte) <= 300),
  add column if not exists fonte_data date;

alter table public.contacts alter column email drop not null;
alter table public.contacts alter column normalized_email drop not null;
alter table public.contacts drop constraint if exists contacts_email_tem_arroba;
alter table public.contacts
  add constraint contacts_email_tem_arroba check (normalized_email is null or position('@' in normalized_email) > 1);
alter table public.contacts drop constraint if exists contacts_email_tamanho;
alter table public.contacts
  add constraint contacts_email_tamanho check ((email is null or length(email) <= 1200) and (phone is null or length(phone) <= 1200));

create index if not exists contacts_papel_idx on public.contacts (organisation_id, papel);

-- A exportação passa a aceitar a lista de organizações (mesma regra: primeiro a auditoria).
create or replace function public.registar_exportacao_crm(
  p_lista text,
  p_linhas integer,
  p_filtros jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
set lock_timeout = '4s'
as $$
begin
  perform public.exigir_papel(array['admin', 'comercial']::public.user_role[]);
  if p_lista is null or p_lista not in ('contactos', 'oportunidades', 'organizacoes') then
    raise exception 'Lista desconhecida.' using errcode = '22023';
  end if;
  if p_linhas is null or p_linhas < 0 or p_linhas > 100000 then
    raise exception 'Número de linhas inválido.' using errcode = '22023';
  end if;
  if p_filtros is not null and (jsonb_typeof(p_filtros) <> 'object' or octet_length(p_filtros::text) > 1000) then
    raise exception 'Filtros inválidos.' using errcode = '22023';
  end if;
  insert into public.audit_log (actor_id, actor_type, action, entity_type, entity_id, after)
  values (auth.uid(), 'user', 'crm.exportar', 'crm_lista', p_lista,
          jsonb_build_object('linhas', p_linhas, 'filtros', coalesce(p_filtros, '{}'::jsonb)));
end;
$$;
