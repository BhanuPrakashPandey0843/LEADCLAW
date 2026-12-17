-- 20261213100000 · Identity and tenancy
--
-- Every tenant-owned row carries tenant_id. Row Level Security compares it with the
-- signed-in user's tenant. Composite foreign keys (tenant_id, parent_id) make it
-- impossible for one tenant's row to point at another tenant's parent, even when the
-- worker bypasses RLS.
--
-- Forward-only: once applied, never edit this file. Write a new migration instead.

create schema if not exists app;

create table public.tenants (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 200),
  created_at  timestamptz not null default now()
);

create table public.users (
  id          uuid primary key references auth.users (id) on delete cascade,
  tenant_id   uuid not null references public.tenants (id) on delete cascade,
  email       text not null check (char_length(email) between 3 and 320),
  role        text not null default 'owner' check (role in ('owner', 'member')),
  created_at  timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, email)
);

create index users_tenant_id_idx on public.users (tenant_id);

-- Helpers ----------------------------------------------------------------------

-- The tenant of the signed-in user, or NULL when there is no membership. A NULL
-- tenant matches no rows, so access is denied by default.
create or replace function app.current_tenant_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.tenant_id from public.users as u where u.id = auth.uid()
$$;

create or replace function app.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Attach to append-only tables. Blocks UPDATE, DELETE and TRUNCATE for every role,
-- including the service role used by the worker.
create or replace function app.forbid_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'table % is append-only', tg_table_name
    using errcode = 'insufficient_privilege';
end;
$$;

-- Standard tenant isolation: enable RLS and allow access only to rows whose tenant_id
-- matches the signed-in user's tenant, for reads and writes alike.
create or replace function app.enable_tenant_rls(tbl text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  execute format('alter table public.%I enable row level security', tbl);
  execute format(
    'create policy %I on public.%I for all to authenticated '
    || 'using (tenant_id = (select app.current_tenant_id())) '
    || 'with check (tenant_id = (select app.current_tenant_id()))',
    tbl || '_tenant_isolation',
    tbl
  );
end;
$$;

-- Privileges -------------------------------------------------------------------

revoke all on schema app from public;
grant usage on schema app to authenticated, service_role;
revoke all on function app.current_tenant_id() from public;
grant execute on function app.current_tenant_id() to authenticated, service_role;

grant usage on schema public to anon, authenticated, service_role;

-- Tables created later start with no browser access. Each migration grants exactly
-- what its own tables need.
alter default privileges in schema public revoke all on tables from anon, authenticated;

-- The worker (service_role) bypasses RLS and needs full table access.
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;

-- Tenants and members ----------------------------------------------------------

alter table public.tenants enable row level security;
alter table public.users enable row level security;

create policy tenants_member_read on public.tenants
  for select to authenticated
  using (id = (select app.current_tenant_id()));

create policy users_same_tenant_read on public.users
  for select to authenticated
  using (tenant_id = (select app.current_tenant_id()));

grant select on public.tenants, public.users to authenticated;
