-- 20261213100400 · Outreach, follow-ups, settings and audit trail

create table public.conversations (
  id                   uuid primary key default gen_random_uuid(),
  tenant_id            uuid not null references public.tenants (id) on delete cascade,
  lead_id              uuid not null,
  contact_id           uuid not null,
  channel              text not null check (channel in ('email', 'x', 'linkedin', 'reddit', 'contact_form', 'marketplace', 'other')),
  provider_thread_id   text not null check (char_length(provider_thread_id) between 1 and 300),
  status               text not null default 'open' check (status in ('open', 'replied', 'closed')),
  last_inbound_at      timestamptz,
  created_at           timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, provider_thread_id),
  foreign key (tenant_id, lead_id) references public.leads (tenant_id, id),
  foreign key (tenant_id, contact_id) references public.contacts (tenant_id, id)
);

create index conversations_lead_idx on public.conversations (tenant_id, lead_id);

create table public.outreach_messages (
  id                    uuid primary key default gen_random_uuid(),
  tenant_id             uuid not null references public.tenants (id) on delete cascade,
  lead_id               uuid not null,
  contact_id            uuid not null,
  conversation_id       uuid,
  channel               text not null check (channel in ('email', 'x', 'linkedin', 'reddit', 'contact_form', 'marketplace', 'other')),
  -- 0 is the first message; 1 and 2 are the two follow-ups allowed by the README.
  sequence_step         smallint not null default 0 check (sequence_step between 0 and 2),
  status                text not null default 'draft' check (status in (
                          'draft', 'approved', 'sending', 'sent', 'needs_review', 'failed', 'blocked', 'cancelled')),
  subject               text check (subject is null or char_length(subject) <= 200),
  body                  text not null check (char_length(body) between 1 and 10000),
  content_hash          text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  claims                jsonb not null default '[]'::jsonb check (jsonb_typeof(claims) = 'array'),
  profile_version       integer not null check (profile_version >= 1),
  model_version         text check (model_version is null or char_length(model_version) <= 100),
  prompt_version        text check (prompt_version is null or char_length(prompt_version) <= 100),
  idempotency_key       text not null check (char_length(idempotency_key) between 1 and 200),
  approved_by           uuid,
  approved_at           timestamptz,
  provider_message_id   text check (provider_message_id is null or char_length(provider_message_id) <= 300),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  -- Human approval cannot be skipped: once a message is past draft it must carry the
  -- approving member and the time of approval.
  constraint outreach_approval_required check (
    status not in ('approved', 'sending', 'sent', 'needs_review', 'failed')
    or (approved_by is not null and approved_at is not null)
  ),
  unique (tenant_id, id),
  unique (tenant_id, idempotency_key),
  foreign key (tenant_id, lead_id) references public.leads (tenant_id, id),
  foreign key (tenant_id, contact_id) references public.contacts (tenant_id, id),
  foreign key (tenant_id, conversation_id) references public.conversations (tenant_id, id),
  foreign key (tenant_id, approved_by) references public.users (tenant_id, id)
);

-- At most one live message per contact, channel and step. A retry or a second worker
-- cannot create a duplicate send.
create unique index outreach_at_most_once
  on public.outreach_messages (tenant_id, contact_id, channel, sequence_step)
  where status in ('sending', 'sent', 'needs_review');

create index outreach_queue_idx on public.outreach_messages (tenant_id, status, created_at desc);
create index outreach_lead_idx on public.outreach_messages (tenant_id, lead_id);

create trigger outreach_messages_touch_updated_at
  before update on public.outreach_messages
  for each row execute function app.touch_updated_at();

create table public.follow_ups (
  id                   uuid primary key default gen_random_uuid(),
  tenant_id            uuid not null references public.tenants (id) on delete cascade,
  conversation_id      uuid not null,
  step                 smallint not null check (step between 1 and 2),
  due_at               timestamptz not null,
  status               text not null default 'draft' check (status in ('draft', 'scheduled', 'sent', 'cancelled')),
  cancelled_reason     text check (cancelled_reason is null or char_length(cancelled_reason) <= 200),
  outreach_message_id  uuid,
  created_at           timestamptz not null default now(),
  constraint follow_up_cancel_has_reason check (status <> 'cancelled' or cancelled_reason is not null),
  unique (tenant_id, id),
  unique (conversation_id, step),
  foreign key (tenant_id, conversation_id) references public.conversations (tenant_id, id),
  foreign key (tenant_id, outreach_message_id) references public.outreach_messages (tenant_id, id)
);

create index follow_ups_due_idx on public.follow_ups (due_at) where status = 'scheduled';

-- Global switches and limits. Defaults are the safe ones: nothing runs or sends until
-- the owner turns it on, and auto-send is off (ADR-009).
create table public.user_settings (
  tenant_id                   uuid primary key references public.tenants (id) on delete cascade,
  global_pause                boolean not null default true,
  auto_send_enabled           boolean not null default false,
  email_daily_cap             smallint not null default 20 check (email_daily_cap between 0 and 100),
  quiet_start_hour            smallint check (quiet_start_hour between 0 and 23),
  quiet_end_hour              smallint check (quiet_end_hour between 0 and 23),
  retention_days_unqualified  integer not null default 30 check (retention_days_unqualified between 1 and 365),
  retention_days_qualified    integer not null default 180 check (retention_days_qualified between 1 and 730),
  updated_at                  timestamptz not null default now()
);

create trigger user_settings_touch_updated_at
  before update on public.user_settings
  for each row execute function app.touch_updated_at();

-- Never-contact records. Stored as hashes so an erasure request does not erase the proof of opt-out.
create table public.suppression_lists (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references public.tenants (id) on delete cascade,
  kind        text not null check (kind in ('email', 'domain', 'handle', 'contact_key')),
  value_hash  text not null check (value_hash ~ '^[0-9a-f]{64}$'),
  reason      text not null check (reason in ('opt_out', 'bounce', 'declined', 'manual', 'legal')),
  source      text not null check (char_length(source) between 1 and 200),
  created_at  timestamptz not null default now(),
  unique (tenant_id, kind, value_hash)
);

create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references public.tenants (id) on delete cascade,
  kind        text not null check (kind in ('daily_report', 'source_down', 'budget_warning', 'heartbeat_lost', 'needs_review')),
  period      text not null check (char_length(period) between 1 and 40),
  channel     text not null check (channel in ('telegram', 'email')),
  payload     jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  sent_at     timestamptz,
  created_at  timestamptz not null default now(),
  unique (tenant_id, kind, period)
);

-- Audit trail. Append-only for every role, including the worker.
create table public.activity_logs (
  id           bigint generated always as identity primary key,
  tenant_id    uuid not null references public.tenants (id) on delete restrict,
  actor_type   text not null check (actor_type in ('user', 'worker', 'system')),
  actor_id     text check (actor_id is null or char_length(actor_id) <= 200),
  action       text not null check (char_length(action) between 1 and 100),
  entity_type  text not null check (char_length(entity_type) between 1 and 60),
  entity_id    text not null check (char_length(entity_id) between 1 and 100),
  before_hash  text check (before_hash is null or before_hash ~ '^[0-9a-f]{64}$'),
  after_hash   text check (after_hash is null or after_hash ~ '^[0-9a-f]{64}$'),
  details      jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  at           timestamptz not null default now()
);

create index activity_logs_tenant_time_idx on public.activity_logs (tenant_id, at desc);
create index activity_logs_entity_idx on public.activity_logs (tenant_id, entity_type, entity_id);

create trigger activity_logs_append_only
  before update or delete on public.activity_logs
  for each row execute function app.forbid_mutation();

create trigger activity_logs_no_truncate
  before truncate on public.activity_logs
  for each statement execute function app.forbid_mutation();

-- Row level security -----------------------------------------------------------

select app.enable_tenant_rls('conversations');
select app.enable_tenant_rls('follow_ups');
select app.enable_tenant_rls('user_settings');
select app.enable_tenant_rls('suppression_lists');
select app.enable_tenant_rls('notifications');
-- Members can read their tenant's audit trail and can record only their own actions:
-- no entry can be forged as the worker or as another member.
alter table public.activity_logs enable row level security;

create policy activity_logs_read_own_tenant on public.activity_logs
  for select to authenticated
  using (tenant_id = (select app.current_tenant_id()));

create policy activity_logs_record_own_actions on public.activity_logs
  for insert to authenticated
  with check (
    tenant_id = (select app.current_tenant_id())
    and actor_type = 'user'
    and actor_id = (select auth.uid())::text
  );

alter table public.outreach_messages enable row level security;

-- Approval belongs to the member who gives it: a member can only record approval in
-- their own name, never in another member's.
create policy outreach_messages_tenant_isolation on public.outreach_messages
  for all to authenticated
  using (tenant_id = (select app.current_tenant_id()))
  with check (
    tenant_id = (select app.current_tenant_id())
    and (approved_by is null or approved_by = (select auth.uid()))
  );

-- Grants -----------------------------------------------------------------------

grant select on public.conversations to authenticated;
grant select, insert, update on public.outreach_messages to authenticated;
grant select, update on public.follow_ups to authenticated;
grant select, insert, update on public.user_settings to authenticated;
grant select, insert on public.suppression_lists to authenticated;
grant select on public.notifications to authenticated;
grant select, insert on public.activity_logs to authenticated;
grant usage on sequence public.activity_logs_id_seq to authenticated;
