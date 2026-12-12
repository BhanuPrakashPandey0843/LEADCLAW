# Phase 2 — Executive Summary and Final Architecture Review

| | |
|---|---|
| Product | LeadClaw AI |
| Phase | 2 — Architecture (documentation only) |
| Status | **For human approval. Phase 3 has not been started.** |
| Research date | 2026-12-12 |

## 1. Recommended architecture (one paragraph)
A **modular monolith** in one TypeScript repo with two processes — a thin **Next.js** dashboard and an always-on **Node.js worker** — sharing packages for domain rules, connectors, AI and data access. **Postgres (Supabase)** is both the system of record and the job queue (**pg-boss**), with Row Level Security from day 1. A **source-policy registry** and connector interface keep platform rules in one place. AI runs through a **provider interface with tiered routing** (rules → Haiku-class → Sonnet-class → Opus-class on demand); the model only extracts and drafts, while **code applies gates, computes the explained score, verifies evidence and decides sending**. Every outbound message needs **human approval** and passes an **at-most-once send gate** (pause switches, caps, suppression, jurisdiction, freshness). MVP sources are **Hacker News, X (read-only, budget-capped) and Manual Capture**; LinkedIn and Reddit are not automated.

## 2. What the research changed
| Finding | Effect |
|---|---|
| Reddit closed to new API users (31 Oct 2026), RSS ended (13 Nov), public API ends March 2027 | Reddit excluded; Manual Capture only |
| X automation rules forbid unsolicited DMs and keyword-triggered replies; reads cost $0.005/post | X is discovery-only with a hard budget; humans send |
| LinkedIn bans bots/third-party copying; no post-search API | No LinkedIn automation; Manual Capture |
| HN APIs are free and documented | First working source at $0 |
| Vercel Hobby non-commercial + daily cron | Recommend one PaaS for web + worker |
| Supabase Free pauses after 7 days and has no automatic backups | Pro for production |
| Gmail: 7-day refresh tokens in Testing; 100-user unverified cap | Personal "in production" OAuth; SaaS needs verification later |
| Bing API retired; Google CSE closing; Brave storage terms restrictive | Web search deferred, pointer-only |
| Two conflicting scoring-weight sets | Third set proposed; approval needed |

## 3. Source verdicts
Integrate now: **Hacker News, X (read-only), Manual Capture** · V1: **Freelancer.com (after terms review), Inbox alerts, Brave (pointer-only), company-site contact fetch** · Defer: Upwork · Exclude: LinkedIn automation, Reddit, RSS job boards, Indie Hackers automation.

## 4. Cost (monthly)
MVP before going live ≈ **$30–50**; production ≈ **$55–85** (X reads $15–30 is the main variable cost; AI ≈ $10–18). Details in `08`.

## 5. Independent architecture review
Reviewing the proposal as a second principal architect:

| Check | Finding | Action |
|---|---|---|
| Overengineering | 21 modules is fine-grained for one developer | Ship M8/M9/M11/M12 as one `pipeline` package; keep contracts |
| Unnecessary infrastructure | Vercel + worker host, Redis, n8n, agent frameworks were all avoidable | Removed/rejected |
| Expensive AI usage | Naive "every post to a big model" would be costly | Tier-0 filter + Haiku-class default; AI ≈ $10–18/mo |
| Unavailable APIs | Reddit new access, LinkedIn post search, Upwork without approval | Excluded/deferred |
| Unauthorized source access | None designed; no scraping, cookies, CAPTCHA bypass, auto-DMs | Enforced by `SourcePolicy` |
| Poor DB boundaries | Worker bypasses RLS | Repository tenant argument + CI isolation tests |
| Security gaps | Prompt injection, SSRF, token theft | Controls in `07`; encrypted tokens; approval |
| Duplicate processing | Retries/restarts could duplicate sends | Idempotency keys, unique index, at-most-once, `needs_review` |
| Unreliable workers | Free schedulers skip runs | Always-on worker, idempotent jobs, watchdog |
| Vendor lock-in | Supabase, Claude | Standard Postgres; provider interface |
| Unclear module responsibilities | Some overlap (normalize/dedupe/qualify/score) | Merge into `pipeline` package |
| Missing failure handling | Ambiguous-send reconciliation unproven | Spike S-2; fail closed |
| Unrealistic assumptions | "Maximum automation", "LinkedIn/Reddit top priority", "near-zero cost" | Reframed with evidence and costs |

## 6. Rejected alternatives
Microservices · Redis/BullMQ · MongoDB · Vercel Hobby for production · Vercel cron as scheduler · n8n as core orchestrator · scraping vendors for LinkedIn/Reddit/X · autonomous X/LinkedIn messaging · unverified email "guessing" · agent frameworks · single large model for all steps.

## 7. Critical technical risks
1. Platform-term drift (R-01). 2. X cost overrun/unknown expansion billing (R-02, R-03). 3. Legal exposure from outreach (R-05). 4. Duplicate/ambiguous sends (R-04). 5. Prompt-injected or hallucinated drafts (R-06). 6. Solo-developer scope (R-15).

## 8. Cost optimization opportunities
Precise X queries and `since_id`; strict Tier-0 filter; Haiku-class default; Batch API for non-urgent work; prompt caching; Brave only for qualified leads; Manual Capture and HN free; use X new-payer credits (up to $70).

## 9. Recommended MVP slice (to keep Phase 3 realistic)
1. Auth + profile + search settings. 2. Manual Capture + HN connector. 3. Normalize/dedupe/triage/score with explanations. 4. Lead list + detail with evidence. 5. Draft generation with verifiers. 6. CRM statuses + activity log. 7. pg-boss schedule + source health + daily Telegram report. 8. X connector with budget guard. 9. Approval + (dry-run) sender. Gmail sending moves to V1 once the send gate and tests exist.

## 10. Outstanding decisions requiring your approval
1. **Scoring weights:** adopt 30/25/15/15/10/5 (conflict between your two documents)?
2. **X budget:** monthly cap (suggested ≤ $30) and "human sends X messages"?
3. **Hosting:** single PaaS for web + worker (Fly.io / Railway / Render) or Vercel Pro?
4. **Database:** Supabase Pro for production before real data?
5. **LinkedIn/Reddit:** accept Manual Capture only?
6. **Sending:** human-approved only through V1; legal review before autonomous email?
7. **Model additions:** extra CRM terminal states and entities `profile_facts`, `worker_heartbeats`?
8. **Markets:** target countries for the first 90 days?

## 11. Readiness score for Phase 3
**75 / 100 — conditional go.** Not higher because key facts rest on secondary sources or were not read.

| Area | Score | Reason |
|---|---|---|
| Architecture clarity | 90 | Boundaries, flows, idempotency defined |
| Source feasibility | 70 | X/HN solid; Freelancer.com, HN terms, Brave storage terms unread; Reddit/LinkedIn resolved as excluded |
| AI design | 85 | Pricing secondary; latency/rate limits/data terms unverified |
| Security | 80 | Strong design; legal review pending |
| Infra & cost | 75 | Hosting prices from secondary sources |
| Legal & compliance | 60 | Summaries only; needs counsel before autonomy |
**Gate to start Phase 3:** approvals 1–8 above + spikes S-1…S-5 (≈ 2–3 days).

## 12. Document map
`01` system · `02` modules · `03` sources · `04` AI · `05` flows/failures · `06` technology/ADRs · `07` security/automation · `08` infrastructure/cost · `09` assumptions/risks.
