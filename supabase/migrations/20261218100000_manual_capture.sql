-- 20261218100000 · Manual capture
--
-- A member pastes the link and text of a post they found. One transaction records the raw post
-- (its link and text, kept as provenance) and, when the text is new, a lead. Two repeats are
-- recognised:
--   * the same link again: nothing new is stored, and the existing lead is returned;
--   * the same text under a different link: the new link is stored and joins the existing lead.
--
-- Runs as the caller (security invoker), so row level security applies to every row it writes.
-- @leadclaw/core prepares and validates the link, text and hash first; the checks here are the
-- last line of defence. Forward-only: never edit this file once applied.

create or replace function public.capture_manual_post(
  p_source_url text,
  p_content text,
  p_text_hash text,
  p_group_key text,
  p_author_handle text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_tenant uuid := app.current_tenant_id();
  v_source_id uuid;
  v_retention integer;
  v_purge_after timestamptz;
  v_lead_id uuid;
begin
  if v_tenant is null then
    raise exception 'not signed in' using errcode = 'insufficient_privilege';
  end if;
  if p_source_url is null or p_source_url !~ '^https?://' or char_length(p_source_url) > 2048 then
    raise exception 'the post link must be an http or https address' using errcode = 'invalid_parameter_value';
  end if;
  if p_content is null or char_length(p_content) < 20 or char_length(p_content) > 20000 then
    raise exception 'the post text must be between 20 and 20000 characters' using errcode = 'invalid_parameter_value';
  end if;
  if p_text_hash is null or p_text_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'the text hash is malformed' using errcode = 'invalid_parameter_value';
  end if;
  if p_group_key is null or char_length(p_group_key) < 1 or char_length(p_group_key) > 200 then
    raise exception 'the group key is malformed' using errcode = 'invalid_parameter_value';
  end if;
  if p_author_handle is not null and char_length(p_author_handle) > 200 then
    raise exception 'the author name is too long' using errcode = 'invalid_parameter_value';
  end if;

  -- The workspace has one manual source, created the first time it is needed.
  insert into public.sources (tenant_id, source_key, enabled)
  values (v_tenant, 'manual', true)
  on conflict (tenant_id, source_key) do nothing;

  select s.id into v_source_id
  from public.sources as s
  where s.tenant_id = v_tenant and s.source_key = 'manual';

  -- The same link again: nothing new is stored.
  select r.lead_id into v_lead_id
  from public.raw_posts as r
  where r.tenant_id = v_tenant
    and r.source_id = v_source_id
    and r.source_item_id = p_source_url;
  if found then
    return jsonb_build_object('status', 'duplicate', 'leadId', v_lead_id);
  end if;

  -- Raw posts are kept for the member's chosen retention period, then purged by the worker.
  select coalesce(
    (select us.retention_days_unqualified from public.user_settings as us where us.tenant_id = v_tenant),
    30
  ) into v_retention;
  v_purge_after := now() + make_interval(days => v_retention);

  -- The same text under a different link: the new link joins the lead that already exists.
  select l.id into v_lead_id
  from public.leads as l
  where l.tenant_id = v_tenant and l.group_key = p_group_key;
  if found then
    insert into public.raw_posts (
      tenant_id, source_id, source_item_id, source_url, content, text_hash,
      author_handle, purge_after, lead_id
    ) values (
      v_tenant, v_source_id, p_source_url, p_source_url, p_content, p_text_hash,
      p_author_handle, v_purge_after, v_lead_id
    );
    return jsonb_build_object('status', 'linked', 'leadId', v_lead_id);
  end if;

  -- A new post: create the lead and its provenance together.
  insert into public.leads (tenant_id, group_key, source_url, status, classification, ai_status)
  values (v_tenant, p_group_key, p_source_url, 'discovered', 'pending', 'pending')
  returning id into v_lead_id;

  insert into public.raw_posts (
    tenant_id, source_id, source_item_id, source_url, content, text_hash,
    author_handle, purge_after, lead_id
  ) values (
    v_tenant, v_source_id, p_source_url, p_source_url, p_content, p_text_hash,
    p_author_handle, v_purge_after, v_lead_id
  );

  insert into public.activity_logs (tenant_id, actor_type, actor_id, action, entity_type, entity_id, details)
  values (
    v_tenant, 'user', (select auth.uid())::text, 'capture', 'lead', v_lead_id::text,
    jsonb_build_object('source', 'manual')
  );

  return jsonb_build_object('status', 'created', 'leadId', v_lead_id);
end;
$$;

revoke all on function public.capture_manual_post(text, text, text, text, text) from public;
grant execute on function public.capture_manual_post(text, text, text, text, text) to authenticated;
