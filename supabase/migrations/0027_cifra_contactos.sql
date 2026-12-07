-- 0027 — Cifra dos dados pessoais dos contactos (AES-256-GCM na aplicação)
--
-- O nome, o e-mail e o telefone de `contacts` passam a chegar cifrados pela
-- aplicação (lib/seguranca/cifra.ts, chave `CRM_CIFRA_CHAVE` só na Vercel).
-- A base nunca vê a chave nem o texto em claro.
--
-- - `normalized_email` passa a `HMAC@domínio`: continua único, em minúsculas e
--   com arroba, por isso a deduplicação e a ligação à organização não mudam.
-- - O nome cifrado é mais comprido do que 200 caracteres: o limite sobe e o
--   de 200 passa a ser verificado na aplicação.
-- - As duas funções de entrada só mudam para gravar o e-mail cifrado
--   (`emailCifrado`) em vez do índice. Sem chave, tudo fica como antes.
-- - A pesquisa por texto deixa de ver dentro dos contactos cifrados: passa a
--   ser feita na aplicação, depois de decifrar (lib/crm/pesquisa.ts).

alter table public.contacts drop constraint if exists contacts_name_check;
alter table public.contacts add constraint contacts_name_check
  check (length(trim(name)) between 1 and 1200);
alter table public.contacts add constraint contacts_email_tamanho
  check (length(email) <= 1200 and (phone is null or length(phone) <= 1200));

CREATE OR REPLACE FUNCTION public.ingest_diagnostic_response(p_questionnaire_slug text, p_payload jsonb, p_normalized jsonb, p_idempotency_key text, p_input_fingerprint text, p_score integer, p_tier text, p_ruleset_version text, p_scoring_version text, p_findings jsonb, p_evidence_bundle jsonb, p_consent_text text, p_consent_version text, p_correlation_id uuid DEFAULT NULL::uuid, p_ip_hash text DEFAULT NULL::text, p_user_agent_hash text DEFAULT NULL::text, p_attribution jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_email          text;
  v_dominio        text;
  v_nome           text;
  v_telefone       text;
  v_empresa        text;
  v_pais           text;
  v_setor          text;
  v_dimensao       text;
  v_versao_id      uuid;
  v_cria_deal      boolean;
  v_contact_id     uuid;
  v_org_id         uuid;
  v_response_id    uuid;
  v_diagnostic_id  uuid;
  v_deal_id        uuid;
  v_existente      public.responses;
  v_publico        boolean;
  v_chave          text;
  v_valor          jsonb;
  v_pos            integer := 0;
  v_atr            jsonb;
  v_canal          text;
  v_campanha       text;
begin
  -- 1. Validação mínima. A validação a sério é do Zod na aplicação; aqui é a
  --    última barreira contra um chamador com bugs.
  if p_idempotency_key is null or p_idempotency_key !~ '^[0-9a-f]{64}$' then
    raise exception 'idempotency_key inválida' using errcode = '22023';
  end if;
  if p_tier not in ('A', 'B', 'C', 'D') then
    raise exception 'tier inválido: %', p_tier using errcode = '22023';
  end if;

  -- 2. Normalização. O e-mail em minúsculas é o que faz a idempotência
  --    funcionar; sem isso «A@x.com» e «a@x.com» seriam pessoas diferentes.
  v_email := lower(trim(p_payload ->> 'workEmail'));
  if v_email is null or position('@' in v_email) < 2 then
    raise exception 'workEmail em falta ou inválido' using errcode = '22023';
  end if;
  v_dominio  := split_part(v_email, '@', 2);
  v_nome     := trim(p_payload ->> 'name');
  v_telefone := trim(p_payload ->> 'phone');
  v_empresa  := trim(p_payload ->> 'company');
  v_pais     := p_payload ->> 'country';
  v_setor    := p_payload ->> 'sector';
  v_dimensao := p_payload ->> 'companySize';

  -- 3. Idempotência. Sai ANTES de escrever seja o que for.
  select * into v_existente from public.responses where idempotency_key = p_idempotency_key;
  if found then
    select id into v_diagnostic_id from public.diagnostics where response_id = v_existente.id;
    select id into v_deal_id from public.deals where source_response_id = v_existente.id;
    select organisation_id into v_org_id from public.contacts where id = v_existente.contact_id;

    return jsonb_build_object(
      'duplicate', true,
      'response_id', v_existente.id,
      'contact_id', v_existente.contact_id,
      'organisation_id', v_org_id,
      'diagnostic_id', v_diagnostic_id,
      'deal_id', v_deal_id,
      'score', p_score,
      'tier', p_tier
    );
  end if;

  -- 4. Versão do questionário. Tem de existir e estar publicada — uma resposta
  --    presa a uma versão que ninguém publicou não é auditável.
  select qv.id, q.creates_deal into v_versao_id, v_cria_deal
  from public.questionnaire_versions qv
  join public.questionnaires q on q.id = qv.questionnaire_id
  where q.slug = p_questionnaire_slug
    and q.active
    and qv.published_at is not null
    and qv.retired_at is null
  order by qv.version desc
  limit 1;

  if v_versao_id is null then
    raise exception 'Nenhuma versão publicada para o questionário "%"', p_questionnaire_slug
      using errcode = '23503';
  end if;

  -- 5. Organização: só com evidência fiável. O domínio do e-mail de trabalho é
  --    a única chave que uso. Domínios de correio pessoal não criam
  --    organização, e nomes nunca fundem. Ver D-11.
  select exists (select 1 from public.public_email_domains where domain = v_dominio)
    into v_publico;

  if not v_publico and v_dominio is not null then
    select id into v_org_id from public.organisations where normalized_domain = v_dominio;

    if v_org_id is null then
      insert into public.organisations (name, normalized_name, domain, normalized_domain,
                                        country_code, sector, size_band)
      values (coalesce(nullif(v_empresa, ''), v_dominio), lower(coalesce(nullif(v_empresa, ''), v_dominio)),
              v_dominio, v_dominio, v_pais, v_setor, v_dimensao)
      returning id into v_org_id;
    end if;
  end if;

  -- 6. Contacto. Upsert pelo e-mail normalizado.
  insert into public.contacts (organisation_id, name, email, normalized_email, phone, role, source)
  values (v_org_id, coalesce(nullif(v_nome, ''), p_payload ->> 'emailCifrado', v_email),
          coalesce(p_payload ->> 'emailCifrado', p_payload ->> 'workEmail'), v_email,
          nullif(v_telefone, ''), p_payload ->> 'decisionRole', 'diagnostico')
  on conflict (normalized_email) do update
    set name            = excluded.name,
        phone           = coalesce(excluded.phone, public.contacts.phone),
        -- Não desassocia de uma organização já conhecida por o novo pedido não
        -- a trazer: perder uma associação é mais caro do que não a ganhar.
        organisation_id = coalesce(excluded.organisation_id, public.contacts.organisation_id)
  returning id into v_contact_id;

  -- 7. Consentimento como registo próprio, com o texto e a versão.
  insert into public.consent_records
    (contact_id, purpose, granted, consent_text, consent_version, source, ip_hash, user_agent_hash)
  values
    (v_contact_id, 'diagnostico-comercial', coalesce((p_payload ->> 'consent')::boolean, false),
     p_consent_text, p_consent_version, 'formulario-diagnostico', p_ip_hash, p_user_agent_hash);

  -- 8. Resposta imutável.
  insert into public.responses
    (questionnaire_version_id, contact_id, raw, normalized, idempotency_key,
     input_fingerprint, ip_hash, user_agent_hash)
  values
    (v_versao_id, v_contact_id, p_payload, p_normalized, p_idempotency_key,
     p_input_fingerprint, p_ip_hash, p_user_agent_hash)
  returning id into v_response_id;

  -- 8-bis. Origem da visita que produziu esta resposta.
  --
  --  Grava-se SEMPRE uma linha, mesmo sem atribuição nenhuma. Uma linha com
  --  tudo a nulo e canal `desconhecido` diz «procurámos e não havia»; uma
  --  linha ausente é ambígua, e tornaria inútil o filtro por `desconhecido`
  --  — que é exactamente o número que interessa vigiar, porque mede quanta
  --  origem estamos a perder.
  v_atr      := coalesce(p_attribution, '{}'::jsonb);
  v_campanha := public.utm_limpo(v_atr ->> 'utm_campaign');
  v_canal    := coalesce(nullif(v_atr ->> 'channel', ''), 'desconhecido');
  if v_canal not in ('gbp','organico','directo','social','referencia','campanha','desconhecido') then
    v_canal := 'desconhecido';
  end if;

  insert into public.response_attribution
    (response_id, utm_source, utm_medium, utm_campaign, utm_content,
     landing_page, referrer_host, first_touch_at, last_touch_at, channel)
  values
    (v_response_id,
     public.utm_limpo(v_atr ->> 'utm_source'),
     public.utm_limpo(v_atr ->> 'utm_medium'),
     v_campanha,
     public.utm_limpo(v_atr ->> 'utm_content'),
     nullif(v_atr ->> 'landing_page', ''),
     nullif(v_atr ->> 'referrer', ''),
     nullif(v_atr ->> 'first_touch_at', '')::timestamptz,
     coalesce(nullif(v_atr ->> 'last_touch_at', '')::timestamptz, now()),
     v_canal);

  -- 9. Respostas normalizadas, uma linha por pergunta, para se poder agregar
  --    sem desmontar JSON em cada consulta.
  for v_chave, v_valor in select * from jsonb_each(p_normalized) loop
    insert into public.response_answers (response_id, question_key, value, position)
    values (v_response_id, v_chave, v_valor, v_pos);
    v_pos := v_pos + 1;
  end loop;

  -- 10. Diagnóstico no estado inicial. A pontuação vem calculada por código
  --     versionado; esta função não a recalcula nem a discute.
  insert into public.diagnostics
    (response_id, ruleset_version, scoring_version, findings, evidence_bundle, score, tier, state)
  values
    (v_response_id, p_ruleset_version, p_scoring_version, p_findings, p_evidence_bundle,
     p_score, p_tier, 'computed')
  returning id into v_diagnostic_id;

  -- 11. Oportunidade, se a política do questionário o determinar.
  if v_cria_deal then
    -- A origem é copiada para a oportunidade, e não lida por junção, porque a
    -- lista do pipeline é filtrada por canal e campanha a cada abertura. É uma
    -- projeção indexada, escrita uma vez na mesma transação que escreve a
    -- fonte de verdade — e um gatilho torna «uma vez» um facto, não um
    -- comentário.
    insert into public.deals (organisation_id, contact_id, source_response_id, stage, tier, score,
                              acquisition_channel, acquisition_campaign)
    values (v_org_id, v_contact_id, v_response_id, 'novo', p_tier, p_score,
            v_canal, v_campanha)
    returning id into v_deal_id;
  end if;

  -- 12. Intenção durável de processar. Na MESMA transação — é isto que impede
  --     a perda silenciosa.
  insert into public.outbox_events
    (topic, aggregate_type, aggregate_id, payload, priority, correlation_id)
  values
    ('diagnostic.computed', 'diagnostic', v_diagnostic_id::text,
     jsonb_build_object(
       'diagnostic_id', v_diagnostic_id,
       'response_id', v_response_id,
       'contact_id', v_contact_id,
       'deal_id', v_deal_id,
       'tier', p_tier
     ),
     case p_tier when 'A' then 10 when 'B' then 30 when 'C' then 60 else 90 end,
     p_correlation_id);

  -- 13. Auditoria.
  insert into public.audit_log
    (actor_type, action, entity_type, entity_id, after, correlation_id, ip_hash)
  values
    ('system', 'ingest', 'diagnostic', v_diagnostic_id::text,
     jsonb_build_object('tier', p_tier, 'score', p_score), p_correlation_id, p_ip_hash);

  return jsonb_build_object(
    'duplicate', false,
    'response_id', v_response_id,
    'contact_id', v_contact_id,
    'organisation_id', v_org_id,
    'diagnostic_id', v_diagnostic_id,
    'deal_id', v_deal_id,
    'score', p_score,
    'tier', p_tier
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.ingest_survey_response(p_token_hash text, p_respostas jsonb, p_idempotency_key text, p_fingerprint text, p_contacto jsonb, p_consentimento_versao text, p_ip_hash text, p_ua_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  l public.survey_links;
  q public.questionnaires;
  v public.questionnaire_versions;
  v_estado text;
  v_contact uuid;
  v_email text;
  v_texto text;
  v_response uuid;
  v_desconhecidas int;
  v_novo boolean := false;
begin
  if p_idempotency_key !~ '^[0-9a-f]{64}$' or p_fingerprint !~ '^[0-9a-f]{64}$' then
    raise exception 'Chaves inválidas.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_respostas) <> 'object' then
    raise exception 'Respostas inválidas.' using errcode = '22023';
  end if;

  if exists (select 1 from public.responses where idempotency_key = p_idempotency_key) then
    return jsonb_build_object('ok', true, 'duplicado', true);
  end if;

  -- O link bloqueado serializa as respostas desse link: o tecto de respostas
  -- não é ultrapassado por duas submissões ao mesmo tempo.
  select * into l from public.survey_links where token_hash = p_token_hash for update;
  if not found then
    return jsonb_build_object('ok', false, 'estado', 'inexistente');
  end if;
  -- Outra vez, já com o link bloqueado: duas entregas da mesma submissão ao
  -- mesmo tempo passam ambas a verificação de cima; a segunda só pode ser
  -- reconhecida aqui, antes de gravar consentimento ou contacto.
  if exists (select 1 from public.responses where idempotency_key = p_idempotency_key) then
    return jsonb_build_object('ok', true, 'duplicado', true);
  end if;
  select * into q from public.questionnaires where id = l.questionnaire_id;
  if q.kind <> 'survey' then
    return jsonb_build_object('ok', false, 'estado', 'inexistente');
  end if;
  v_estado := public.estado_do_link(l, q);
  if v_estado <> 'aberto' then
    return jsonb_build_object('ok', false, 'estado', v_estado);
  end if;

  -- Limite durável por origem: o da aplicação vive em memória e vale por
  -- instância. 50 em 10 minutos por link e IP deixa responder uma sala
  -- inteira atrás do mesmo router e trava um script.
  if p_ip_hash is not null and (
       select count(*) from public.responses
        where survey_link_id = l.id and ip_hash = p_ip_hash
          and submitted_at > now() - interval '10 minutes') >= 50 then
    return jsonb_build_object('ok', false, 'estado', 'limitado');
  end if;

  select * into v from public.questionnaire_versions
   where questionnaire_id = q.id and published_at is not null and retired_at is null
   order by version desc limit 1;

  select count(*) into v_desconhecidas
    from jsonb_object_keys(p_respostas) k
   where not exists (
     select 1 from jsonb_array_elements(v.spec->'perguntas') p
     where p->>'chave' = k and p->>'tipo' <> 'seccao'
   );
  if v_desconhecidas > 0 then
    raise exception 'Respostas a perguntas que o inquérito não tem.' using errcode = '22023';
  end if;

  -- Contacto: só com email E consentimento, e só se o inquérito o pede.
  v_email := lower(trim(coalesce(p_contacto->>'email', '')));
  v_texto := v.spec->'contacto'->>'textoConsentimento';
  if v_email <> '' and (p_contacto->>'consentimento')::boolean is true and v_texto is not null then
    if position('@' in v_email) <= 1 or length(v_email) > 254 then
      raise exception 'Email inválido.' using errcode = '22023';
    end if;
    insert into public.contacts (name, email, normalized_email, phone, source)
    values (case when p_contacto ? 'emailCifrado'
                 then coalesce(nullif(trim(p_contacto->>'nome'), ''), p_contacto->>'emailCifrado')
                 else left(coalesce(nullif(trim(p_contacto->>'nome'), ''), v_email), 200) end,
            coalesce(p_contacto->>'emailCifrado', v_email), v_email,
            nullif(trim(coalesce(p_contacto->>'telefone', '')), ''), 'inquerito')
    on conflict (normalized_email) do nothing
    returning id into v_contact;
    v_novo := v_contact is not null;
    if v_novo then
      -- O email não é verificado: este consentimento é auto-declarado por
      -- quem tinha o link. Só se regista para o contacto que esta resposta
      -- criou — nunca se junta «prova» de consentimento a alguém que já
      -- existia no CRM, porque qualquer pessoa pode escrever o email de outra.
      insert into public.consent_records
        (contact_id, purpose, granted, consent_text, consent_version, source, ip_hash, user_agent_hash)
      values (v_contact, 'inquerito', true, v_texto, left(p_consentimento_versao, 40), 'inquerito',
              p_ip_hash, p_ua_hash);
    else
      select id into v_contact from public.contacts where normalized_email = v_email;
    end if;
  end if;

  begin
    insert into public.responses
      (questionnaire_version_id, contact_id, survey_link_id, raw, normalized,
       idempotency_key, input_fingerprint, ip_hash, user_agent_hash)
    values (v.id, v_contact, l.id, p_respostas, p_respostas,
            p_idempotency_key, p_fingerprint, p_ip_hash, p_ua_hash)
    returning id into v_response;
  exception when unique_violation then
    -- Duas entregas da mesma submissão ao mesmo tempo: a segunda é a repetição.
    return jsonb_build_object('ok', true, 'duplicado', true);
  end;

  insert into public.response_answers (response_id, question_key, value, position)
  select v_response, r.key, r.value, (p.ord - 1)::int
    from jsonb_array_elements(v.spec->'perguntas') with ordinality as p(q, ord)
    join jsonb_each(p_respostas) as r on r.key = p.q->>'chave';

  if v_contact is not null then
    insert into public.activities (contact_id, activity_type, actor_type, metadata)
    values (v_contact, 'inquerito_respondido', 'system',
            jsonb_strip_nulls(jsonb_build_object(
              'inquerito', q.id, 'resposta', v_response,
              -- Email não verificado: num contacto que já existia, esta
              -- actividade pode ter sido escrita por outra pessoa.
              'contacto_existente', not v_novo,
              'organizacao', left(nullif(trim(coalesce(p_contacto->>'organizacao', '')), ''), 160))));
  end if;

  insert into public.analytics_events (name, channel, origin, props)
  values ('survey_submitted', 'desconhecido', 'servidor', jsonb_build_object('surveyId', q.id));

  insert into public.audit_log (actor_type, action, entity_type, entity_id, after)
  values ('system', 'inquerito.resposta', 'response', v_response::text,
          jsonb_build_object('inquerito', q.id, 'versao', v.version, 'com_contacto', v_contact is not null));

  return jsonb_build_object('ok', true, 'duplicado', false);
end;
$function$;
