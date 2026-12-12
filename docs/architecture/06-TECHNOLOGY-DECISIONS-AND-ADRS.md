# 06 — Technology Decisions, Database Boundaries and ADRs

| | |
|---|---|
| Status | Draft for approval · Research date 2026-12-12 |
| Evidence labels | **[V]** official page · **[S]** secondary · **[A]** assumption |

## 1. Purpose
Record what is chosen, what was rejected and why; define the conceptual data entities and tenant boundaries (no SQL — detailed schema is Phase 3).

## 2. Scope
Technology evaluation (17 candidates), 19 entities (+2 proposed), 14 ADRs.

## 3. Technology evaluation
| Layer | Verdict | Alternatives | Cost / complexity | Operational implications |
|---|---|---|---|---|
| Next.js + TypeScript | **Accept** | Remix, SvelteKit, plain React + API | Free; familiar to the developer | Run as Node server (not edge-only) so web and worker share one image |
| Tailwind + shadcn/ui | **Accept** | Mantine, MUI | Free; fast dashboards | Copy-in components = no dependency lock |
| Backend = Next server | **Accept as thin BFF only** | Fastify/Nest API | Free | No long-running work here; worker owns everything slow |
| Supabase Postgres | **Accept** (dev Free; prod Pro) | Neon, RDS, self-hosted | Free: 500 MB, **pauses after 7 days idle**, no auto backups; Pro **$25/mo**: 8 GB, daily backups (7 d), no pausing [V/S] | Pause on Free would silently stop discovery → prod must not be Free once live |
| Supabase Auth | **Accept** | Auth.js, Clerk | Free ≤ 50k MAU [S] | RLS integration is the reason |
| Node.js worker | **Accept** | Python worker | Free | Same language/types as web |
| Queue | **pg-boss on Postgres** | BullMQ+Redis, Graphile Worker, Supabase pgmq | Free; Node ≥ 22.12, Postgres ≥ 13; SKIP LOCKED, cron, retries/backoff, DLQ, dashboard pkg [V] | Needs a **direct/session** DB connection (pooler-transaction mode likely unsuitable **[A — verify]**) |
| Claude Code (dev tool) | **Accept (development only)** | Cursor, Codex | Subscription **[A]** | Not a runtime dependency |
| Anthropic Claude API | **Accept** | OpenAI, Gemini, local | Pay-per-token; ≈ $10–20/mo at MVP volume (`04`) | Pin model IDs; eval before upgrades |
| Provider abstraction | **Accept, thin** | LangChain/Vercel AI SDK | Free | One interface, no framework; avoids lock-in without agent frameworks |
| Gmail API | **Accept (human-approved sends)** | SES/Resend/SendGrid, SMTP | Free; limits: **500 msgs/day free Gmail** [S], **2,000/day Workspace** [V]; Workspace per-day recipients/external caps [V] | Replies land in the same mailbox → reply tracking is natural. OAuth caveats in `07` |
| Hosting | **Modify** (see ADR-005) | Vercel + worker host | Vercel Hobby = personal, **non-commercial** [V]; Pro ≈ $20 [S] | Hobby cron once/day ±59 min [V] |
| GitHub | **Accept** | GitLab | Free private repos; Actions 2,000 min/mo [V] | Scheduled workflows are best-effort [S] |
| Vitest + Playwright | **Accept** | Jest, Cypress | Free | Contract tests with fixtures; Playwright for approval flow |
| Monitoring | **Accept: structured JSON logs + error tracker** | Datadog, Grafana | Supabase log retention 1 day Free / 7 days Pro [S]; error-tracker free tiers **[A — not researched]** | Ship logs to an external sink before relying on them |

## 4. Conceptual data entities
All tenant-owned tables carry `tenant_id` (UUID) and have RLS `tenant_id = auth tenant`. Worker uses service role → repositories always filter by tenant (tests enforce).

| Entity | Purpose | Key relationships | Important fields | Uniqueness |
|---|---|---|---|---|
| `users` | Identity (maps to Supabase Auth) | 1:n memberships | id, email, tenant_id, role | email per tenant |
| `user_profiles` | The user's professional profile | 1:1 user; 1:n `user_services` | headline, availability, min_budget, countries, tone, signature, **opt-out footer + postal address**, version | one active version |
| `user_services` | Offered services/skills & portfolio items | n:1 profile | category, skill, level, portfolio_url, outcome_text, confirmed_at | (profile, skill) |
| `sources` | Per-tenant source enablement + health | 1:n connections, queries | source_id, enabled, paused, health, last_success_at, daily_budget, cost_today | (tenant, source_id) |
| `source_connections` | Credentials/OAuth for a source | n:1 source | encrypted_token, scope, expires_at, status | (tenant, source_id, account) |
| `search_queries` | No-code saved searches | n:m sources | phrases, include/exclude, max_age_h, min_score, language, region, enabled, cursor_state | (tenant, name) |
| `raw_posts` | Exactly what a source returned (or the user captured) | n:1 source; n:1 lead | source, source_item_id, **source_url**, **discovered_at**, posted_at, payload (per policy), text_hash, availability, purge_after | (tenant, source, source_item_id) |
| `leads` | Deduplicated opportunity | 1:n raw_posts, scores, messages; n:1 company/contact | status, classification, intent_type, engagement_type, categories, skills, group_key, source_url, discovered_at, ai_status | (tenant, group_key) |
| `lead_scores` | Append-only scoring versions | n:1 lead | total, tier, factors JSON (value, weight, reason, evidence), scoring_version, model_version | (lead, scoring_version, created_at) |
| `companies` | Organization entity | 1:n contacts, leads | name, domain, website, country, notes | (tenant, domain) |
| `contacts` | A reachable person/route with provenance | n:1 company; 1:n messages | name, role, email, x_handle, linkedin_url, **contact_source_url**, found_at, verification_state, jurisdiction, **contact_key** | (tenant, contact_key) |
| `outreach_messages` | Drafts and sent messages | n:1 lead, contact, conversation | channel, step, status, subject, body, content_hash, claims JSON, profile_version, model/prompt versions, approved_by/at, idempotency_key, provider_message_id | partial unique (tenant, contact, channel, step) for `sending/sent/needs_review` |
| `conversations` | Thread per prospect/channel | 1:n messages | provider_thread_id, last_inbound_at, status | (tenant, provider_thread_id) |
| `follow_ups` | Scheduled nudges | n:1 conversation | step, due_at, status, cancelled_reason | (conversation, step) |
| `activity_logs` | Append-only audit trail | polymorphic | actor, action, entity, before/after hash, at | none (append-only; UPDATE/DELETE revoked) |
| `notifications` | Reports/alerts sent | n:1 tenant | kind, period, channel, payload, sent_at | (tenant, kind, period) |
| `user_settings` | Global switches and limits | 1:1 tenant | global_pause, per-channel daily caps, quiet hours, retention days, auto_send flags (default false) | one row per tenant |
| `suppression_lists` | Never-contact records | n:1 tenant | type (email/domain/handle), value_hash, reason, source, created_at | (tenant, type, value_hash) |
| `integration_events` | Outbound API calls (+ cost units) and inbound webhooks | n:1 source | source, operation, units, cost_usd, status, request_id, at | none |
| **Proposed addition** `profile_facts` | Atomic, user-confirmed claims the AI may cite | n:1 profile | fact_id, text, kind, portfolio_url, confirmed_at, version | (profile, fact_id) |
| **Proposed addition** `worker_heartbeats` | Liveness + queue depth | n:1 tenant/global | worker_id, beat_at, version, queue_depth | (worker_id) |

Boundaries: `raw_posts` may be purged under source policy while `leads` keep derived, non-source-restricted fields and the URL. `suppression_lists` store **hashes** where possible so a "delete my data" request does not remove the proof of opt-out. The queue schema (`pgboss`) is **not exposed** through Supabase's REST layer.

## 5. Architecture Decision Records

### ADR-001 — Modular monolith, two processes
- **Decision:** one repo, `web` + `worker` processes sharing packages. **Context:** one developer, one active user. **Alternatives:** microservices; serverless functions per stage. **Advantages:** simple deploy/debug/test, shared types, transactional consistency. **Disadvantages:** discipline needed to keep module boundaries. **Reason:** no demonstrated need for independent scaling. **Consequences:** boundaries enforced by package rules and lint; revisit only on measured bottleneck.

### ADR-002 — PostgreSQL (not MongoDB)
- **Context:** relational data (leads↔contacts↔messages), uniqueness/idempotency constraints, RLS, transactions. **Alternatives:** MongoDB/Atlas, Firestore. **Advantages:** constraints guarantee dedupe and at-most-once; JSONB for AI payloads. **Disadvantages:** schema migrations. **Reason:** correctness features are the product. **Consequences:** migrations via versioned SQL (Phase 3).

### ADR-003 — Supabase (not bare managed Postgres)
- **Alternatives:** Neon (free tier suspends after minutes, not 7 days [S]), RDS, self-host. **Advantages:** Auth + RLS + Postgres in one; local CLI stack. **Disadvantages:** Free tier **pauses after 7 days idle** and has **no automatic backups** [S/V KB]; Pro $25/mo. **Reason:** fastest path to multi-tenant-safe auth. **Consequences:** dev on Free; **production on Pro before real outreach data exists** (needs approval); portable because only standard Postgres features + Auth are used.

### ADR-004 — Postgres-backed queue (pg-boss)
- **Alternatives:** BullMQ + Redis (extra service/cost), Graphile Worker (good alternative), Supabase pgmq (no backoff/max attempts config [S]), n8n. **Advantages:** transactional enqueue with business writes, retries/backoff/DLQ/cron/unique jobs, no new infra. **Disadvantages:** table bloat at high volume (irrelevant at this scale), requires session-capable connection. **Reason:** minimum infrastructure. **Consequences:** direct DB connection string for the worker; `pgboss` schema hidden from REST.

### ADR-005 — Web + worker on one PaaS (replaces "Vercel + worker host")
- **Context:** Vercel Hobby is "non-commercial, personal use only" [V]; Hobby cron is **once per day**, ±59 min [V]; function max 300 s [V]. A tool used to win paid client work is arguably commercial **[A]**. **Alternatives:** (a) Vercel Hobby + GitHub Actions cron ($0, but terms risk); (b) Vercel **Pro ≈ $20/mo** + worker host ($5–7); (c) **one PaaS** (Fly.io shared-cpu-1x ≈ $2.19/mo per process [S]; Railway Hobby $5 + usage [S]; Render Starter $7/service [S]); (d) VPS (Hetzner ≈ €6 [S]) with Docker. **Advantages of (c):** cheapest compliant option, single deploy, always-on worker, no cron limits. **Disadvantages:** less polished Next.js DX than Vercel; you operate containers. **Reason:** compliance + cost + simplicity. **Consequences:** Dockerfile with two entrypoints; **flagged for approval** (user may prefer Vercel Pro).

### ADR-006 — Scheduling
- **Decision:** pg-boss cron inside the always-on worker; GitHub Actions cron used **only** as a watchdog and weekly backup. **Alternatives:** Vercel cron; Supabase pg_cron + Edge Functions; GH Actions as main scheduler. **Reason:** GH scheduled runs can be delayed/skipped [S]; Vercel Hobby is daily-only [V]. **Consequences:** all jobs idempotent so missed/duplicate ticks are harmless.

### ADR-007 — AI provider abstraction with tiered routing
- See `04`. **Alternatives:** direct SDK calls everywhere; agent frameworks. **Advantages:** swap models/providers, central cost accounting. **Disadvantages:** small indirection. **Consequences:** only `ai` package imports an SDK; prompts/schemas versioned.

### ADR-008 — Source strategy: official access only
- **Decision:** X (read-only), HN, Manual Capture in MVP; Freelancer.com/Inbox/Brave in V1; **no automated LinkedIn or Reddit**. **Alternatives:** scraping vendors; browser automation. **Reason:** verified platform terms (`03`); legal and account risk outweighs coverage. **Consequences:** Manual Capture UX must be excellent; some intent is unreachable automatically.

### ADR-009 — Human-approved sending; autonomy deferred
- **Decision:** `auto_send_enabled=false` by default; per-channel; X/LinkedIn can never be auto. **Alternatives:** autonomous email from day 1. **Reason:** reputation, law (`07`), X rules. **Consequences:** V2 autonomy limited to email with policy gates, caps, suppression and region rules.

### ADR-010 — Evidence-bound generation (claim ledger)
- **Decision:** drafts must carry machine-checked evidence. **Alternatives:** trust the prompt. **Reason:** requirement "never invent client requirements/experience". **Consequences:** extra tokens and a verifier module; fewer embarrassing sends.

### ADR-011 — Email through the user's own Gmail mailbox
- **Alternatives:** transactional/bulk ESPs (Amazon SES, Resend, SendGrid — **pricing not researched**), SMTP. **Advantages:** replies and threads in the same mailbox; reputation of a real inbox; no new vendor. **Disadvantages:** OAuth consent friction (see `07`); 500/day (free Gmail) [S]; no bulk features by design. **Reason:** matches low-volume, high-relevance outreach. **Consequences:** daily cap default ≤ 20.

### ADR-012 — Source Policy registry in code
- **Decision:** each connector ships a `SourcePolicy` (storage mode, retention, deletion duty, auto-send flag, AI-training flag). **Reason:** WWR forbids storing data [V]; Brave reportedly forbids caching [S]; Reddit imposes deletion/AI limits [S]. **Consequences:** one place to react to term changes.

### ADR-013 — Multi-tenancy from day 1 (`tenant_id` + RLS)
- **Alternatives:** add later; separate schema/db per tenant. **Reason:** retrofitting isolation is expensive; RLS is cheap now. **Disadvantages:** worker bypasses RLS → repository discipline + cross-tenant tests. **Consequences:** billing deferred; no org/team features yet.

### ADR-014 — Observability baseline
- **Decision:** structured JSON logs with correlation IDs (`lead_id`, `job_id`), error tracker, heartbeat, budget meters, DLQ. **Alternatives:** full APM. **Reason:** proportionate. **Open:** choose error-tracker/log sink (free-tier limits not researched).

## 6. Risks
Supabase Free pause / no backups (mitigated by Pro for prod) · ADR-005 changes the brief's stack (needs approval) · pg-boss connection mode **[A]**.

## 7. Open questions
1. Approve ADR-003 (Pro for prod, ≈ $25/mo) and ADR-005 (single PaaS)?
2. Approve the two proposed entities (`profile_facts`, `worker_heartbeats`)?
3. Pick error-tracker/log sink in Phase 3 after reading current free tiers.

## 8. References
Supabase pricing https://supabase.com/pricing · Supabase KB https://supabase.com/kb/faqs/platform/database-only-cost · Vercel Hobby https://vercel.com/docs/plans/hobby · Vercel cron https://vercel.com/docs/cron-jobs/usage-and-pricing · pg-boss https://github.com/timgit/pg-boss · GitHub Actions billing https://docs.github.com/en/billing/concepts/product-billing/github-actions · Gmail limits https://knowledge.workspace.google.com/admin/gmail/gmail-sending-limits-in-google-workspace · Hosting price roundup (secondary) https://dev.to/vikasprogrammer/heroku-alternatives-2026-6-always-on-picks-from-219mo-bpm
