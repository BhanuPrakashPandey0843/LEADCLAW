-- 20261213100500 · Sign-in membership, atomic profile versions and session-based tenant defaults

-- Gives a new sign-in its own workspace, exactly once. Calling it again returns the same
-- tenant, so the sign-in callback can run it on every login without side effects.
create or replace function public.ensure_membership()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_tenant uuid;
  v_email text;
begin
  if v_user is null then
    raise exception 'not signed in' using errcode = 'insufficient_privilege';
  end if;

  select u.tenant_id into v_tenant from public.users as u where u.id = v_user;
  if v_tenant is not null then
    return v_tenant;
  end if;

  select a.email into v_email from auth.users as a where a.id = v_user;

  insert into public.tenants (name) values ('Workspace') returning id into v_tenant;
  insert into public.users (id, tenant_id, email, role)
    values (v_user, v_tenant, coalesce(v_email, 'unknown@invalid'), 'owner');
  insert into public.user_settings (tenant_id) values (v_tenant);
  return v_tenant;
end;
$$;

revoke all on function public.ensure_membership() from public;
grant execute on function public.ensure_membership() to authenticated;

-- Saves a profile as a new version and retires the previous one in one transaction.
-- Outreach drafts record the profile version they were written from, so this must be atomic.
-- Runs as the caller (security invoker), so row level security still applies.
create or replace function public.save_profile_version(p_profile jsonb, p_services jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_tenant uuid := app.current_tenant_id();
  v_version integer;
  v_profile_id uuid;
begin
  if v_user is null or v_tenant is null then
    raise exception 'not signed in' using errcode = 'insufficient_privilege';
  end if;
  if jsonb_typeof(p_profile) <> 'object' or jsonb_typeof(p_services) <> 'array' then
    raise exception 'profile must be an object and services a list'
      using errcode = 'invalid_parameter_value';
  end if;

  select coalesce(max(p.version), 0) + 1 into v_version
  from public.user_profiles as p
  where p.user_id = v_user;

  -- Retire the current version first, so the one-active-version index is never violated.
  update public.user_profiles set is_active = false
  where user_id = v_user and is_active;

  insert into public.user_profiles (
    tenant_id, user_id, version, is_active, headline, availability, min_budget_amount,
    min_budget_currency, countries, tone, signature, opt_out_footer, postal_address
  ) values (
    v_tenant,
    v_user,
    v_version,
    true,
    coalesce(p_profile->>'headline', ''),
    coalesce(p_profile->>'availability', ''),
    nullif(p_profile->>'minBudgetAmount', '')::numeric,
    coalesce(p_profile->>'minBudgetCurrency', 'USD'),
    array(select jsonb_array_elements_text(coalesce(p_profile->'countries', '[]'::jsonb))),
    coalesce(p_profile->>'tone', ''),
    coalesce(p_profile->>'signature', ''),
    coalesce(p_profile->>'optOutFooter', ''),
    coalesce(p_profile->>'postalAddress', '')
  )
  returning id into v_profile_id;

  insert into public.user_services (tenant_id, profile_id, category, skill, level, portfolio_url, outcome_text)
  select v_tenant, v_profile_id, s->>'category', s->>'skill', s->>'level', s->>'portfolioUrl',
         coalesce(s->>'outcomeText', '')
  from jsonb_array_elements(p_services) as s;

  return v_profile_id;
end;
$$;

revoke all on function public.save_profile_version(jsonb, jsonb) from public;
grant execute on function public.save_profile_version(jsonb, jsonb) to authenticated;

-- Writes from the browser take their tenant from the session, so a client never has to
-- send one. Row level security still rejects any row whose tenant differs.
do $$
declare
  t text;
begin
  foreach t in array array[
    'sources', 'search_queries', 'companies', 'contacts', 'leads', 'raw_posts',
    'suppression_lists', 'profile_facts', 'user_services', 'user_profiles',
    'outreach_messages', 'activity_logs', 'user_settings'
  ] loop
    execute format('alter table public.%I alter column tenant_id set default app.current_tenant_id()', t);
  end loop;
end
$$;
