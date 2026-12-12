# 08 — Infrastructure and Deployment

| | |
|---|---|
| Status | Draft for approval · Research date 2026-12-12 |
| Evidence labels | **[V]** official page · **[S]** secondary · **[A]** assumption / not researched |

## 1. Purpose
Design a cost-efficient development, staging and production setup, with realistic monthly costs separated into free-tier infrastructure, optional paid infrastructure, variable AI cost and third-party API cost.

## 2. Scope
Environments, hosting options, secrets, CI/CD, logging/monitoring, backups, migrations, scheduled jobs, worker health, cost breakdown.

## 3. Hosting decision (see ADR-005)
| Option | Fixed cost / month | Compliance & limits | Verdict |
|---|---|---|---|
| **A. Vercel Hobby + GitHub Actions cron + Supabase Free** | $0 | Hobby = **personal, non-commercial only** [V]; cron **once/day, ±59 min** [V]; Supabase Free pauses after 7 days idle and has no automatic backups [S/V KB]; GH scheduled runs can skip [S] | Fine for a throw-away prototype; **not recommended** for a business tool |
| **B. One PaaS, two processes (web + worker) + Supabase** | **≈ $5–10** [S/A] | Always-on worker; no cron limit; Fly.io shared-cpu-1x 256 MB ≈ $2.19, 512 MB ≈ $3.69 per machine; Railway Hobby $5 + usage; Render Starter $7/service [S]. Next.js likely needs ≥ 512 MB [A] | **Recommended** |
| **C. Vercel Pro + worker host + Supabase Pro** | ≈ $20 + $5–7 + $25 | Vercel Pro ≈ $20/seat [S]; best Next.js DX | Choose only if you value DX over ≈ $15–20/month |
| **D. Single VPS (Hetzner ≈ €6) with Docker** | ≈ €6–10 | You operate OS, patches, backups | Cheapest hardware, highest ops burden |

## 4. Environments
| Environment | Purpose | Stack | Data |
|---|---|---|---|
| **Local** | Daily development | Supabase CLI local stack (Docker), web + worker via `docker compose`, **mock connectors with recorded fixtures**, sender in **dry-run mode** (writes a file, never calls Gmail) | Synthetic tenants (two) |
| **Dev** | Integration checks with real APIs at tiny scale | Second Supabase project (Free allows 2 active projects [S]); X dev credits with a **$5 console spending limit** [V]; Claude key with low limit | Test accounts only |
| **Staging** | Pre-release rehearsal | **Merged with Dev in MVP** (avoid a third database); promote to a separate project when multi-user | — |
| **Production** | Real use | Supabase **Pro** (before real outreach data exists), PaaS app (web + worker) | Real; backed up |
Rule: **production credentials never exist on a laptop.**

## 5. Configuration and secrets
- Config via environment variables validated at boot (Zod); app refuses to start with missing/invalid values.
- Secrets in the PaaS secret store and GitHub encrypted secrets; `.env.example` lists names only; per-environment keys; rotation runbook.
- Feature flags and kill switches live in the database (`user_settings`), not env vars, so they work without a deploy.

## 6. CI/CD (GitHub Actions — 2,000 free minutes/month on private repos [V])
| Stage | Trigger | Steps |
|---|---|---|
| CI | Pull request | install (locked), typecheck, lint (incl. "no raw SQL outside `db`"), unit tests, **connector contract tests** against fixtures, RLS/tenant-isolation tests on an ephemeral Postgres, migration dry-run, Playwright smoke (approval flow) |
| CD | Merge to `main` | build image → apply migrations to Dev → deploy Dev → manual approval → migrations to Prod → deploy Prod → post-deploy health check |
| Scheduled (free) | Cron | **Worker watchdog** every 15 min; **weekly encrypted `pg_dump`** |
Budget: ~5 min per CI run × ~100 runs/month ≈ 500 minutes — inside the free allowance **[A]**.

## 7. Database migrations
Versioned SQL migrations in the repo, applied by the CI/CD job (Supabase CLI or equivalent) — **forward-only, expand/contract** (add → backfill → switch → drop later). Never edit an applied migration. Detailed schema design is Phase 3; **no migrations are written in Phase 2**.

## 8. Scheduled jobs
Primary scheduler: **pg-boss cron inside the always-on worker** (survives restarts; jobs are idempotent).
| Job | Cadence (default) |
|---|---|
| X discovery | every 2–4 h (waking hours), budget-guarded |
| HN discovery | hourly |
| Freelancer.com (V1) | every 1–2 h |
| Inbox + Gmail reply sync (V1) | every 15 min |
| Research / verification | on demand (event-driven) |
| Follow-up due check | every 30 min |
| Daily report | once, at user's local morning (IST by default) |
| Retention sweeper | daily |
| Stale `sending` sweeper | every 5 min |
| Source health probes | every 15 min when degraded |

## 9. Worker health checks
1. Heartbeat row every 30 s (`worker_heartbeats`: id, version, queue depth).
2. Container health endpoint (`/healthz`: DB reachable, heartbeat fresh) and PaaS restart-on-failure.
3. **GitHub Actions watchdog** (every 15 min) reads the heartbeat; if older than 20 min → Telegram alert (an independent path that still works if the worker is dead).
4. Alerts: DLQ count > 0, any `needs_review` message, source `degraded`, budget ≥ 80%, queue depth rising for > 30 min.
5. Web dashboard shows the same indicators.

## 10. Logging, monitoring and error reporting
- **Structured JSON logs** with correlation fields (`tenant_id`, `lead_id`, `job_id`, `connector`, `request_id`); no tokens, no full email bodies.
- Supabase log retention is **1 day on Free / 7 days on Pro** [S] → ship application logs to an external sink; **choice of sink/error tracker is deferred to Phase 3** because current free tiers were **not researched**.
- Metrics (from DB, no extra vendor): jobs per queue, failure rates, cost per source/AI tier, send counts, bounce rate.

## 11. Backup and restoration
| Environment | Backups | Restore plan |
|---|---|---|
| Dev | none needed | Re-seed from fixtures |
| Prod on **Supabase Pro** | Daily backups, 7-day retention [V KB]; PITR is a **+$100/month per 7 days** add-on [V] — **not recommended** at this scale | Restore into a new project, verify, switch |
| Prod on Free (if ever) | **No automatic backups** [S] → weekly encrypted `pg_dump` via GitHub Actions to private storage | Quarterly restore drill |
Also export suppression list and `activity_logs` monthly to encrypted storage (they are legally valuable).

## 12. Cost breakdown (monthly, as researched 2026-12-12)

### 12.1 Free-tier infrastructure (fixed)
| Item | Cost | Limits / caveats |
|---|---|---|
| GitHub Free (private repo, Actions) | $0 | 2,000 Actions minutes, 500 MB artifacts [V] |
| Supabase Free (Dev) | $0 | 2 projects, 500 MB DB, 1 GB storage, 50k MAU, **pauses after 7 days idle**, no auto backups [S/V KB] |
| Hacker News APIs | $0 | Algolia 10,000 req/h/IP [V] |
| Telegram Bot API | $0 **[A — assumed free; not verified this session]** | — |
| Gmail (own mailbox) | $0 | ~500 msgs/day cap on free Gmail [S] |

### 12.2 Paid infrastructure (optional → recommended for production)
| Item | Cost | Note |
|---|---|---|
| Supabase Pro (Prod) | **$25** (incl. $10 compute credit) [V KB] | 8 GB DB, 250 GB egress, daily backups, no pausing |
| PaaS for web + worker | **≈ $5–10** [S/A] | Option B |
| Vercel Pro (only if option C) | ≈ $20 [S] | Replaces nothing in B |
| Custom domain + DNS | ≈ $1/month **[A — not researched]** | Needed for sender reputation |
| Google Workspace mailbox (optional) | **not researched** | 2,000 msgs/day [V] |
| Error tracker / log sink | $0–10 **[A]** | Decide in Phase 3 |

### 12.3 Variable AI cost
≈ **$10/month** at the X cap (~6,000 posts/month) and ≈ $18 at 10,000 posts/month — Claude unit prices from secondary trackers; calculation in `04` §8.2.

### 12.4 Third-party API cost
| Item | Cost |
|---|---|
| **X reads** | **$0.005/post** [V] → **$15 / $30 / $75** at 100 / 200 / 500 posts per day. New payers can earn up to **$70** in free credits [V]. Suggested hard cap **$30** |
| X user lookups | $0.010 each [V] — only for qualified leads |
| Brave Search (V1) | $5 per 1,000 requests; **$5 monthly credit ≈ 1,000 requests** [V] |
| Freelancer.com, HN, Manual Capture | $0 **[A for Freelancer — terms unread]** |

### 12.5 Scenario totals
| Scenario | Fixed | Variable | **Total / month** |
|---|---|---|---|
| Prototype (option A, not recommended) | $0 | X $15 + AI $5 | **≈ $20** (plus terms/backup risk) |
| **MVP before going live (B, Supabase Free)** | $5–10 | X $15–30 + AI $10 | **≈ $30–50** |
| **Production (B + Supabase Pro)** | $30–35 | X $15–30 + AI $10–18 | **≈ $55–85** |
| Production with Vercel Pro (C) | $50–55 | same | **≈ $75–105** |
"Near-zero infrastructure" is achievable only for the prototype; the honest floor for a compliant, backed-up production is ≈ $30/month fixed, and **X reads are the largest variable cost**.

## 13. Cost-saving levers
Precise X queries and `since_id`; read X for *recent* hours only; Tier-0 filter before AI; Haiku-class by default; Batch API for non-urgent re-scoring (−50% [S]); prompt caching of the profile block; run Brave only for qualified leads; Manual Capture and HN cost nothing.

## 14. Alternatives
Neon instead of Supabase (free tier suspends after minutes, not days [S]; no Auth/RLS bundle); Cloudflare Workers/Pages (not researched); Supabase Edge Functions + `pg_cron` as scheduler (possible; 150-s function limits **[A]**; splits logic across two runtimes).

## 15. Risks
Hosting price drift (S-only data) · Next.js memory sizing on 256 MB machines · free-tier pause on Supabase Free · GitHub cron unreliability (only used for watchdog/backup).

## 16. Open questions
1. Approve Option B (single PaaS) — which vendor: Fly.io, Railway or Render?
2. Approve Supabase Pro for production?
3. Custom sending domain now or later?

## 17. References
Supabase pricing https://supabase.com/pricing · Supabase KB https://supabase.com/kb/faqs/platform/database-only-cost · Vercel Hobby https://vercel.com/docs/plans/hobby · Vercel cron https://vercel.com/docs/cron-jobs/usage-and-pricing · GitHub Actions billing https://docs.github.com/en/billing/concepts/product-billing/github-actions · X pricing https://docs.x.com/x-api/getting-started/pricing.md · Brave pricing https://api-dashboard.search.brave.com/documentation/pricing · Gmail limits https://knowledge.workspace.google.com/admin/gmail/gmail-sending-limits-in-google-workspace · Hosting prices (secondary) https://dev.to/vikasprogrammer/heroku-alternatives-2026-6-always-on-picks-from-219mo-bpm , https://dev.to/hpoyrazk/running-a-nodejs-api-and-a-worker-together-7h9
