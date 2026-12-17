-- 20261213100100 · Profile
--
-- What the freelancer offers. The AI may only claim what is confirmed here:
-- profile_facts.confirmed_at is required, so an unconfirmed fact cannot exist.

create table public.user_profiles (
  id                   uuid primary key default gen_random_uuid(),
  tenant_id            uuid not null references public.tenants (id) on delete cascade,
  user_id              uuid not null,
  version              integer not null check (version >= 1),
  is_active            boolean not null default false,
  headline             text not null default '' check (char_length(headline) <= 200),
  availability         text not null default '' check (char_length(availability) <= 200),
  min_budget_amount    numeric(12, 2) check (min_budget_amount is null or min_budget_amount >= 0),
  min_budget_currency  char(3) not null default 'USD' check (min_budget_currency ~ '^[A-Z]{3}$'),
  countries            text[] not null default '{}',
  tone                 text not null default '' check (char_length(tone) <= 500),
  signature            text not null default '' check (char_length(signature) <= 1000),
  opt_out_footer       text not null default '' check (char_length(opt_out_footer) <= 500),
  postal_address       text not null default '' check (char_length(postal_address) <= 500),
  created_at           timestamptz not null default now(),
  unique (tenant_id, id),
  unique (user_id, version),
  foreign key (tenant_id, user_id) references public.users (tenant_id, id) on delete cascade
);

-- Exactly one active profile version per user.
create unique index user_profiles_one_active_per_user
  on public.user_profiles (user_id) where is_active;

create index user_profiles_tenant_idx on public.user_profiles (tenant_id);

create table public.user_services (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null references public.tenants (id) on delete cascade,
  profile_id     uuid not null,
  category       text not null check (char_length(category) between 1 and 80),
  skill          text not null check (char_length(skill) between 1 and 80),
  level          text check (level in ('beginner', 'intermediate', 'advanced', 'expert')),
  portfolio_url  text check (portfolio_url is null or (char_length(portfolio_url) <= 2048 and portfolio_url ~ '^https://')),
  outcome_text   text not null default '' check (char_length(outcome_text) <= 1000),
  confirmed_at   timestamptz,
  created_at     timestamptz not null default now(),
  unique (tenant_id, id),
  unique (profile_id, skill),
  foreign key (tenant_id, profile_id) references public.user_profiles (tenant_id, id) on delete cascade
);

create index user_services_tenant_idx on public.user_services (tenant_id);

create table public.profile_facts (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null references public.tenants (id) on delete cascade,
  profile_id     uuid not null,
  fact_id        text not null check (fact_id ~ '^[a-z0-9][a-z0-9_.-]{0,63}$'),
  kind           text not null check (kind in ('skill', 'project', 'credential', 'availability', 'rate', 'other')),
  statement      text not null check (char_length(statement) between 1 and 500),
  portfolio_url  text check (portfolio_url is null or (char_length(portfolio_url) <= 2048 and portfolio_url ~ '^https://')),
  confirmed_at   timestamptz not null,
  version        integer not null default 1 check (version >= 1),
  created_at     timestamptz not null default now(),
  unique (tenant_id, id),
  unique (profile_id, fact_id),
  foreign key (tenant_id, profile_id) references public.user_profiles (tenant_id, id) on delete cascade
);

create index profile_facts_tenant_idx on public.profile_facts (tenant_id);

-- Row level security ------------------------------------------------------------

-- A member manages only their own profile. The user_id check stops one member from
-- writing a profile into another member's name.
alter table public.user_profiles enable row level security;

create policy user_profiles_own on public.user_profiles
  for all to authenticated
  using (tenant_id = (select app.current_tenant_id()) and user_id = (select auth.uid()))
  with check (tenant_id = (select app.current_tenant_id()) and user_id = (select auth.uid()));

select app.enable_tenant_rls('user_services');
select app.enable_tenant_rls('profile_facts');

grant select, insert, update on public.user_profiles to authenticated;
grant select, insert, update, delete on public.user_services to authenticated;
grant select, insert, delete on public.profile_facts to authenticated;
