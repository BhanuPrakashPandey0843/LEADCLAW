-- 20261213100300 · Companies, contacts, leads, scores and raw posts

create table public.companies (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references public.tenants (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 200),
  domain      text check (domain is null or domain ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$'),
  website     text check (website is null or (char_length(website) <= 2048 and website ~ '^https://')),
  country     text check (country is null or country ~ '^[A-Z]{2}$'),
  notes       text not null default '' check (char_length(notes) <= 2000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, domain)
);

create trigger companies_touch_updated_at
  before update on public.companies
  for each row execute function app.touch_updated_at();

-- A contact exists only with a publicly published or self-posted route, always with
-- the page it came from. Guessed addresses have no representation in this schema.
create table public.contacts (
  id                   uuid primary key default gen_random_uuid(),
  tenant_id            uuid not null references public.tenants (id) on delete cascade,
  company_id           uuid,
  name                 text check (name is null or char_length(name) <= 200),
  role                 text check (role is null or char_length(role) <= 200),
  email                text check (email is null or (char_length(email) <= 320 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  x_handle             text check (x_handle is null or x_handle ~ '^[A-Za-z0-9_]{1,15}$'),
  linkedin_url         text check (linkedin_url is null or (char_length(linkedin_url) <= 2048 and linkedin_url ~ '^https://([a-z]+\.)?linkedin\.com/')),
  contact_source_url   text not null check (char_length(contact_source_url) <= 2048 and contact_source_url ~ '^https://'),
  verification_state   text not null default 'unverified' check (verification_state in ('unverified', 'published_route', 'self_posted', 'rejected')),
  jurisdiction         text not null default 'unknown' check (jurisdiction in ('unknown', 'india', 'eu_uk', 'canada', 'us', 'other')),
  contact_key          text not null check (char_length(contact_key) between 1 and 200),
  found_at             timestamptz not null default now(),
  created_at           timestamptz not null default now(),
  constraint contacts_has_route check (email is not null or x_handle is not null or linkedin_url is not null),
  unique (tenant_id, id),
  unique (tenant_id, contact_key),
  foreign key (tenant_id, company_id) references public.companies (tenant_id, id)
);

create index contacts_company_idx on public.contacts (tenant_id, company_id);

create table public.leads (
  id                  uuid primary key default gen_random_uuid(),
  tenant_id           uuid not null references public.tenants (id) on delete cascade,
  status              text not null default 'discovered' check (status in (
                        'discovered', 'rejected', 'qualified', 'contact_researched', 'drafted',
                        'approved', 'sent', 'awaiting_response', 'interested', 'proposal_sent',
                        'won', 'lost', 'declined', 'stale', 'source_gone')),
  classification      text not null default 'pending' check (classification in ('pending', 'qualified', 'rejected', 'needs_human')),
  intent_type         text check (intent_type is null or char_length(intent_type) <= 80),
  engagement_type     text not null default 'unknown' check (engagement_type in ('freelance', 'full_time', 'unknown')),
  service_categories  text[] not null default '{}',
  required_skills     text[] not null default '{}',
  group_key           text not null check (char_length(group_key) between 1 and 200),
  source_url          text not null check (char_length(source_url) <= 2048 and source_url ~ '^https?://'),
  discovered_at       timestamptz not null default now(),
  ai_status           text not null default 'pending' check (ai_status in ('pending', 'done', 'deferred', 'failed')),
  current_score       smallint check (current_score is null or current_score between 0 and 100),
  current_tier        text check (current_tier is null or current_tier in ('high', 'medium', 'low', 'archive')),
  company_id          uuid,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, group_key),
  foreign key (tenant_id, company_id) references public.companies (tenant_id, id)
);

-- Lead list ordered by score, and the status board.
create index leads_ranking_idx on public.leads (tenant_id, current_score desc nulls last, discovered_at desc);
create index leads_status_idx on public.leads (tenant_id, status);
create index leads_company_idx on public.leads (tenant_id, company_id);

-- Allowed status moves. This copy mirrors LEAD_TRANSITIONS in packages/core; a test
-- fails if the two drift apart. The database enforces it even if application code is wrong.
create table app.lead_status_transitions (
  from_status  text not null,
  to_status    text not null,
  primary key (from_status, to_status)
);

insert into app.lead_status_transitions (from_status, to_status) values
  ('discovered', 'qualified'),
  ('discovered', 'rejected'),
  ('qualified', 'contact_researched'),
  ('qualified', 'source_gone'),
  ('contact_researched', 'drafted'),
  ('drafted', 'approved'),
  ('drafted', 'source_gone'),
  ('approved', 'sent'),
  ('sent', 'awaiting_response'),
  ('awaiting_response', 'interested'),
  ('awaiting_response', 'declined'),
  ('awaiting_response', 'stale'),
  ('interested', 'proposal_sent'),
  ('proposal_sent', 'won'),
  ('proposal_sent', 'lost');

create or replace function app.enforce_lead_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'discovered' then
      raise exception 'a new lead must start as discovered, not %', new.status
        using errcode = 'check_violation';
    end if;
    return new;
  end if;

  if new.status is distinct from old.status and not exists (
    select 1
    from app.lead_status_transitions as t
    where t.from_status = old.status and t.to_status = new.status
  ) then
    raise exception 'illegal lead status change: % -> %', old.status, new.status
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger leads_enforce_status
  before insert or update of status on public.leads
  for each row execute function app.enforce_lead_status();

create trigger leads_touch_updated_at
  before update on public.leads
  for each row execute function app.touch_updated_at();

-- Score history. Append-only: each scoring run adds a row, none is rewritten.
create table public.lead_scores (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references public.tenants (id) on delete restrict,
  lead_id          uuid not null,
  total            smallint not null check (total between 0 and 100),
  raw_total        smallint not null check (raw_total between 0 and 100),
  cap              smallint not null check (cap between 0 and 100),
  tier             text not null check (tier in ('high', 'medium', 'low', 'archive')),
  factors          jsonb not null check (jsonb_typeof(factors) = 'array'),
  gates            jsonb not null default '[]'::jsonb check (jsonb_typeof(gates) = 'array'),
  scoring_version  text not null check (char_length(scoring_version) between 1 and 50),
  model_version    text check (model_version is null or char_length(model_version) <= 100),
  created_at       timestamptz not null default now(),
  -- The stored total is exactly the lower of the raw total and the gate cap.
  constraint lead_scores_total_is_capped check (total = least(raw_total, cap)),
  unique (tenant_id, id),
  unique (lead_id, scoring_version, created_at),
  foreign key (tenant_id, lead_id) references public.leads (tenant_id, id)
);

create index lead_scores_lead_idx on public.lead_scores (tenant_id, lead_id, created_at desc);

create trigger lead_scores_append_only
  before update or delete on public.lead_scores
  for each row execute function app.forbid_mutation();

create trigger lead_scores_no_truncate
  before truncate on public.lead_scores
  for each statement execute function app.forbid_mutation();

-- Everything a source returned, kept with the URL and discovery time it came from.
-- Provenance is immutable: the source URL, item id and discovery time cannot change.
create table public.raw_posts (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants (id) on delete cascade,
  source_id       uuid not null,
  source_item_id  text not null check (char_length(source_item_id) between 1 and 500),
  source_url      text not null check (char_length(source_url) <= 2048 and source_url ~ '^https?://'),
  discovered_at   timestamptz not null default now(),
  posted_at       timestamptz,
  author_handle   text check (author_handle is null or char_length(author_handle) <= 200),
  content         text check (content is null or char_length(content) <= 20000),
  text_hash       text not null check (text_hash ~ '^[0-9a-f]{64}$'),
  availability    text not null default 'available' check (availability in ('available', 'gone', 'deleted', 'unknown')),
  purge_after     timestamptz not null,
  lead_id         uuid,
  created_at      timestamptz not null default now(),
  unique (tenant_id, source_id, source_item_id),
  unique (tenant_id, id),
  foreign key (tenant_id, source_id) references public.sources (tenant_id, id),
  foreign key (tenant_id, lead_id) references public.leads (tenant_id, id)
);

create index raw_posts_recent_idx on public.raw_posts (tenant_id, discovered_at desc);
create index raw_posts_lead_idx on public.raw_posts (tenant_id, lead_id);
create index raw_posts_purge_idx on public.raw_posts (purge_after);

create or replace function app.protect_provenance()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.source_url is distinct from old.source_url
     or new.source_item_id is distinct from old.source_item_id
     or new.discovered_at is distinct from old.discovered_at then
    raise exception 'provenance fields of raw_posts are immutable'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger raw_posts_protect_provenance
  before update on public.raw_posts
  for each row execute function app.protect_provenance();

-- Row level security and grants -------------------------------------------------

select app.enable_tenant_rls('companies');
select app.enable_tenant_rls('contacts');
select app.enable_tenant_rls('leads');
select app.enable_tenant_rls('lead_scores');
select app.enable_tenant_rls('raw_posts');

grant select, insert, update on public.companies to authenticated;
grant select, insert, update on public.contacts to authenticated;
grant select, insert, update on public.leads to authenticated;
grant select, insert on public.lead_scores to authenticated;
grant select, insert on public.raw_posts to authenticated;
