-- 0041 — AGORAMOZ Skills Store.
--
-- Uma compra não cria conta: entra directamente no CRM que já existe.
--   loja_encomendas  → a encomenda e o estado do pagamento (PayPal)
--   contacts         → upsert pelo e-mail normalizado (source = 'loja')
--   organisations    → só se o comprador indicar a empresa
--   deals            → oportunidade em «ganho», com valor e moeda; aparece na
--                      fila «A facturar» que já existe
--
-- Segurança: RLS ligado e nenhuma política para anon/authenticated na tabela;
-- só o service role (rotas do servidor) escreve. A equipa lê pelo admin, que
-- usa o mesmo cliente do servidor. O token de download guarda-se em hash.

create table if not exists public.loja_encomendas (
  id uuid primary key default extensions.gen_random_uuid(),
  produto_id text not null check (produto_id ~ '^[a-z0-9-]{2,60}$'),
  valor_cents integer not null check (valor_cents > 0),
  moeda text not null default 'USD' check (moeda in ('USD', 'EUR')),
  estado text not null default 'criada'
    check (estado in ('criada', 'paga', 'reembolsada', 'recusada', 'cancelada')),
  idioma text not null default 'pt' check (idioma in ('pt', 'en')),
  -- Dados do comprador, já cifrados pelo servidor quando há CRM_CIFRA_CHAVE.
  contacto jsonb not null,
  paypal_order_id text unique check (paypal_order_id is null or length(paypal_order_id) between 5 and 64),
  paypal_capture_id text unique check (paypal_capture_id is null or length(paypal_capture_id) between 5 and 64),
  contact_id uuid references public.contacts(id) on delete set null,
  deal_id uuid references public.deals(id) on delete set null,
  token_hash text unique check (token_hash is null or token_hash ~ '^[0-9a-f]{64}$'),
  token_expira_em timestamptz,
  downloads integer not null default 0 check (downloads between 0 and 1000),
  paga_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists loja_encomendas_estado_idx on public.loja_encomendas (estado, created_at desc);

alter table public.loja_encomendas enable row level security;
revoke all on public.loja_encomendas from anon, authenticated;

-- ── Registar a compra paga: encomenda → contacto → oportunidade «ganho» ────
-- Idempotente: a segunda chamada para a mesma encomenda devolve o que já foi
-- registado e não cria nada. O valor vem da própria encomenda (que o servidor
-- escreveu a partir do catálogo), nunca de quem chama.
create or replace function public.registar_compra_loja(
  p_encomenda uuid,
  p_capture_id text,
  p_token_hash text,
  p_token_expira_em timestamptz
) returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_enc public.loja_encomendas%rowtype;
  v_email text;
  v_org_id uuid;
  v_contact_id uuid;
  v_deal_id uuid;
  v_empresa text;
begin
  select * into v_enc from public.loja_encomendas where id = p_encomenda for update;
  if not found then
    raise exception 'Encomenda inexistente' using errcode = 'P0002';
  end if;

  if v_enc.estado = 'paga' then
    return jsonb_build_object('estado', 'ja_paga', 'contact_id', v_enc.contact_id, 'deal_id', v_enc.deal_id);
  end if;
  if v_enc.estado <> 'criada' then
    raise exception 'Encomenda no estado %', v_enc.estado using errcode = '22023';
  end if;

  v_email := lower(trim(v_enc.contacto ->> 'workEmail'));
  if v_email is null or position('@' in v_email) < 2 then
    raise exception 'Contacto sem e-mail' using errcode = '22023';
  end if;

  -- Organização só com nome indicado; procura pelo nome normalizado.
  v_empresa := nullif(trim(v_enc.contacto ->> 'empresa'), '');
  if v_empresa is not null then
    select id into v_org_id from public.organisations where normalized_name = lower(v_empresa) limit 1;
    if v_org_id is null then
      insert into public.organisations (name, normalized_name)
      values (left(v_empresa, 200), lower(left(v_empresa, 200)))
      returning id into v_org_id;
    end if;
  end if;

  insert into public.contacts (organisation_id, name, email, normalized_email, phone, source)
  values (v_org_id,
          coalesce(nullif(v_enc.contacto ->> 'name', ''), v_enc.contacto ->> 'emailCifrado', v_email),
          coalesce(v_enc.contacto ->> 'emailCifrado', v_email),
          v_email,
          nullif(v_enc.contacto ->> 'phone', ''),
          'loja')
  on conflict (normalized_email) do update
    set organisation_id = coalesce(public.contacts.organisation_id, excluded.organisation_id)
  returning id into v_contact_id;

  insert into public.deals (organisation_id, contact_id, stage, valor, moeda, proxima_accao, acquisition_channel)
  values (v_org_id, v_contact_id, 'ganho', v_enc.valor_cents / 100.0, v_enc.moeda,
          left('Loja: ' || v_enc.produto_id || ' (PayPal ' || p_capture_id || ')', 300), 'directo')
  returning id into v_deal_id;

  update public.loja_encomendas
     set estado = 'paga', paga_em = now(), updated_at = now(),
         paypal_capture_id = p_capture_id, contact_id = v_contact_id, deal_id = v_deal_id,
         token_hash = p_token_hash, token_expira_em = p_token_expira_em
   where id = p_encomenda;

  insert into public.audit_log (actor_type, action, entity_type, entity_id, after)
  values ('system', 'loja.compra', 'loja_encomenda', p_encomenda::text,
          jsonb_build_object('produto', v_enc.produto_id, 'valor_cents', v_enc.valor_cents, 'deal_id', v_deal_id));

  return jsonb_build_object('estado', 'paga', 'contact_id', v_contact_id, 'deal_id', v_deal_id);
end;
$$;

revoke all on function public.registar_compra_loja(uuid, text, text, timestamptz) from public, anon, authenticated;

-- ── Contar um download (atómico, com limite) ──────────────────────────────
create or replace function public.usar_token_loja(p_token_hash text, p_limite integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_enc public.loja_encomendas%rowtype;
begin
  update public.loja_encomendas
     set downloads = downloads + 1, updated_at = now()
   where token_hash = p_token_hash
     and estado = 'paga'
     and token_expira_em > now()
     and downloads < p_limite
  returning * into v_enc;
  if not found then
    return jsonb_build_object('ok', false);
  end if;
  return jsonb_build_object('ok', true, 'produto_id', v_enc.produto_id, 'encomenda', v_enc.id);
end;
$$;

revoke all on function public.usar_token_loja(text, integer) from public, anon, authenticated;
