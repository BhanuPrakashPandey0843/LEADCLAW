-- 20261213100200 · Sources, searches and worker health

create table public.sources (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null references public.tenants (id) on delete cascade,
  source_key        text not null check (source_key ~ '^[a-z][a-z0-9_]{1,40}$'),
  enabled           boolean not null default false,
  paused            boolean not null default false,
  health            text not null default 'ok' check (health in ('ok', 'degraded', 'down')),
  last_success_at   timestamptz,
  daily_budget_usd  numeric(10, 4) check (daily_budget_usd is null or daily_budget_usd >= 0),
  cost_today_usd    numeric(10, 4) not null default 0 check (cost_today_usd >= 0),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, source_key)
);

-- Credentials. The worker encrypts the token (AES-256-GCM) before storing it. Members
-- may see that a connection exists, but never the token itself (see grants below).
create table public.source_connections (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references public.tenants (id) on delete cascade,
  source_id        uuid not null,
  account          text not null check (char_length(account) between 1 and 320),
  encrypted_token  bytea not null,
  scope            text not null default '' check (char_length(scope) <= 1000),
  expires_at       timestamptz,
  status           text not null default 'active' check (status in ('active', 'expired', 'revoked')),
  created_at       timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, source_id, account),
  foreign key (tenant_id, source_id) references public.sources (tenant_id, id) on delete cascade
);

create table public.search_queries (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references public.tenants (id) on delete cascade,
  name             text not null check (char_length(name) between 1 and 120),
  phrases          text[] not null check (cardinality(phrases) between 1 and 50),
  exclude_phrases  text[] not null default '{}' check (cardinality(exclude_phrases) <= 50),
  max_age_hours    integer not null default 72 check (max_age_hours between 1 and 720),
  min_score        smallint not null default 60 check (min_score between 0 and 100),
  language         text not null default 'en' check (language ~ '^[a-z]{2}(-[A-Za-z]{2,4})?$'),
  enabled          boolean not null default true,
  cursor_state     jsonb not null default '{}'::jsonb check (jsonb_typeof(cursor_state) = 'object'),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, name)
);

create table public.search_query_sources (
  tenant_id        uuid not null references public.tenants (id) on delete cascade,
  search_query_id  uuid not null,
  source_id        uuid not null,
  primary key (search_query_id, source_id),
  foreign key (tenant_id, search_query_id) references public.search_queries (tenant_id, id) on delete cascade,
  foreign key (tenant_id, source_id) references public.sources (tenant_id, id) on delete cascade
);

create index search_query_sources_source_idx on public.search_query_sources (tenant_id, source_id);

-- Outbound API calls and their cost. Append-only: a cost record is never rewritten.
create table public.integration_events (
  id          bigint generated always as identity primary key,
  tenant_id   uuid not null references public.tenants (id) on delete restrict,
  source_id   uuid,
  operation   text not null check (char_length(operation) between 1 and 100),
  units       numeric(14, 2) not null default 0 check (units >= 0),
  cost_usd    numeric(10, 4) not null default 0 check (cost_usd >= 0),
  status      text not null check (status in ('ok', 'error', 'rate_limited', 'budget_blocked')),
  request_id  text check (char_length(request_id) <= 200),
  at          timestamptz not null default now(),
  foreign key (tenant_id, source_id) references public.sources (tenant_id, id)
);

create index integration_events_tenant_time_idx on public.integration_events (tenant_id, at desc);

create trigger integration_events_append_only
  before update or delete on public.integration_events
  for each row execute function app.forbid_mutation();

create trigger integration_events_no_truncate
  before truncate on public.integration_events
  for each statement execute function app.forbid_mutation();

-- Worker liveness. Global, not tenant-owned: only the service role reads or writes it.
create table public.worker_heartbeats (
  worker_id    text primary key check (char_length(worker_id) between 1 and 200),
  beat_at      timestamptz not null default now(),
  version      text not null check (char_length(version) between 1 and 50),
  queue_depth  integer not null default 0 check (queue_depth >= 0)
);

alter table public.worker_heartbeats enable row level security;
-- Deliberately no policy and no grant for members.

create trigger sources_touch_updated_at
  before update on public.sources
  for each row execute function app.touch_updated_at();

create trigger search_queries_touch_updated_at
  before update on public.search_queries
  for each row execute function app.touch_updated_at();

-- Row level security and grants -------------------------------------------------

select app.enable_tenant_rls('sources');
select app.enable_tenant_rls('source_connections');
select app.enable_tenant_rls('search_queries');
select app.enable_tenant_rls('search_query_sources');
select app.enable_tenant_rls('integration_events');

grant select, insert, update on public.sources to authenticated;
grant select, insert, update, delete on public.search_queries to authenticated;
grant select, insert, delete on public.search_query_sources to authenticated;
-- Column-level grant: members can list connections but cannot read encrypted_token.
grant select (id, tenant_id, source_id, account, scope, expires_at, status, created_at)
  on public.source_connections to authenticated;
grant select on public.integration_events to authenticated;
