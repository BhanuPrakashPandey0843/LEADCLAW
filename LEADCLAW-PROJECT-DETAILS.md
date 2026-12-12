# LeadClaw AI — Project Details

*Single-file description of the project. Written 2026-12-12 after the Phase 2 architecture research. The detailed documents live in `D:\ai\docs\architecture\` (see §14).*

---

## 1. What LeadClaw AI is
An AI-powered **freelance client discovery, qualification and outreach platform** for a freelance software developer. It watches *permitted* sources for people who publicly say they need a developer, decides whether each post is a genuine paid buying opportunity, finds a lawful public contact route, writes an individually personalized pitch, and tracks the lead through a CRM until the opportunity is won, lost or closed.

**Product type:** personal AI agent / SaaS-ready web app · **Primary interface:** web dashboard · **Initial deployment:** one user (personal use) · **Initial budget:** near-zero fixed infrastructure · **Initial market:** India and international · **Long-term:** multi-user SaaS for other freelancers.

## 2. The problem
Finding freelance clients is manual and repetitive: search X/LinkedIn/Reddit for "looking for a website developer", open posts, judge recency and fit, find the author's company and contact details, write a personalized message, send it, log it in a spreadsheet, and remember to follow up. LeadClaw automates the repeatable parts and puts qualified opportunities in one dashboard.

## 3. Core idea: buying intent, not job ads
The system looks for **people and businesses who recently expressed intent to hire, outsource or buy development work** — e.g. a founder needing an MVP, an owner wanting a website redesign, an HR person seeking a freelance developer, an agency seeking a white-label partner, someone needing a React/Next.js/Shopify/WordPress/AI-chatbot developer. It must recognise intent even without hiring keywords ("Can anyone recommend a developer?", "Our current developer is unavailable"), and it must tell a **freelance project** apart from a **full-time vacancy**.

## 4. The user (initial)
A freelance developer offering: website development; React.js / Next.js; MERN stack; Node.js and backend; WordPress; Shopify; AI integrations, LLM apps and chatbots; mobile apps. The profile (skills, portfolio links, minimum budget, countries, availability, tone) is stored so the AI only claims things that are true.

## 5. End-to-end workflow
Source discovery → raw collection → normalization → deduplication → AI extraction → qualification → scoring → prospect research → contact verification → personalized drafts → **human approval** → permitted sending → reply tracking → follow-ups → analytics.

## 6. Sources — what research found (checked 2026-12-12)
| Source | Verdict | Why |
|---|---|---|
| **Hacker News** | **MVP — integrate** | Official free APIs; monthly "Freelancer? Seeking freelancer?" threads hold real buyers |
| **X (Twitter)** | **MVP — discovery only** | Official pay-per-use API: **$0.005 per post read**, 3M reads/cycle cap. Automated unsolicited DMs/replies are **prohibited**, so a human sends X messages |
| **Manual Capture** | **MVP — integrate** | You paste a post URL/text; AI qualifies and drafts; you send. Covers LinkedIn, Reddit, Indie Hackers safely |
| **LinkedIn** | **No automation** | User Agreement bans bots, automated messaging and third-party copying; no general post-search API |
| **Reddit** | **Excluded for now** | Self-service API closed Nov 2025; new requests stopped 31 Oct 2026; RSS ended 13 Nov 2026; public API ends March 2027; commercial use needs a contract |
| **Freelancer.com** | V1 (after terms review) | Official REST API; outputs are bid drafts you submit |
| **Upwork** | Deferred | Scraping and job-watcher bots banned; API needs approval |
| **Public web search (Brave)** | V1, pointer-only | $5 per 1,000 requests, $5 monthly credit; terms reportedly restrict storing results. Bing API retired; Google Custom Search closing 1 Jan 2027 |
| **Inbox alerts** | V1 | Parse job-alert emails delivered to your own mailbox (shares Gmail OAuth) |
| **RSS job boards** | Excluded | Mostly employment, weak intent; some forbid storing data |

New sources plug in through a **connector interface** + per-source **policy** (storage mode, retention, auto-send allowed, AI-training allowed), so adding or switching one off never touches the core.

## 7. AI approach
- **Tiered routing:** free rules first → cheap Haiku-class model for triage + extraction → Sonnet-class model only for borderline leads and all drafts → Opus-class only on a manual "Deep review" button.
- **LLM extracts and drafts; code calculates and decides.** Structured JSON outputs with evidence quotes that code verifies against the source text.
- **No invented facts:** every claim in a draft cites either a quote from the prospect's post or a confirmed fact in your profile; links limited to an allowlist.
- **Prompt-injection safe:** the model has no tools; posts are treated as hostile data.
- **Estimated AI cost:** about **$10–20 per month** at MVP volume (the X reads cost more than the AI).

## 8. Lead scoring (0–100, always explained)
Recommended weights (needs your approval — your two documents disagree): **buying intent 30 · skill/service fit 25 · freshness 15 · contactability 15 · requirement clarity 10 · commercial signal 5**. Hard gates cap the score: full-time jobs, promotions, spam, unrelated or unpaid (if excluded) posts can never rank high. Tiers: 80–100 high, 60–79 medium, 40–59 low, below 40 archive. Each score stores a reason per factor.

## 9. Outreach and safeguards
- **Modes:** Manual (drafts only) → **Semi-automatic (send after approval) — default for MVP/V1** → Autonomous (V2, email only, behind gates).
- **Channels:** email (Gmail API from your own mailbox, ≤ ~20/day default), X (human sends), LinkedIn (human sends), Reddit/other (human posts), contact form, marketplace proposals (human submits).
- **Safeguards (non-negotiable):** global pause, per-source pause, per-channel daily limits, suppression list, opt-out handling (signed opt-out link + reply keywords), bounce tracking, audit trail, **at-most-once sending** (never a duplicate after a crash or retry), no repeated contact after a decline, no guessed email addresses, jurisdiction gate (CAN-SPAM, UK PECR/GDPR, Canada CASL, India DPDP considered; not legal advice).

## 10. CRM and follow-ups
Statuses: new lead discovered → AI qualified → contact researched → message drafted → message sent → awaiting response → interested/meeting → proposal sent → won / lost / rejected (plus declined, stale, source-gone). Replies stop all follow-ups automatically; follow-up drafts are scheduled (max 2) and need approval; full conversation history is kept.

## 11. Dashboard pages
Overview · Discover · Qualified leads · Lead details · Outreach · CRM pipeline · Follow-ups · Search settings (add a keyword with no code: pick sources, max post age, min score) · Profile settings · Analytics · plus Admin (source health, budgets, kill switches, dead-letter queue). Daily report by Telegram or email.

## 12. Technology (recommended)
Next.js + TypeScript, Tailwind + shadcn/ui · Supabase Postgres + Auth with Row Level Security from day 1 · separate Node.js worker with a **Postgres-backed queue (pg-boss)** · Anthropic Claude API behind a provider interface · Gmail API · GitHub + Actions · Vitest + Playwright · structured logs + error tracking.
**One change proposed to your list:** host web and worker together on one small PaaS (Fly.io / Railway / Render, about $5–10/month) instead of Vercel + a separate worker host, because Vercel Hobby is non-commercial and limited to daily cron. Needs your approval.
Architecture style: **modular monolith**, two processes, shared packages — no microservices, no Redis, no agent frameworks.

## 13. Releases and acceptance criteria
**MVP:** Manual Capture + Hacker News + X discovery, AI scoring, dashboard, personalized drafts, CRM. **V1:** Gmail sending/reply tracking, follow-ups, analytics, Freelancer.com, Inbox alerts, Brave. **V2:** more authorized sources, deeper research, optional autonomous email.

| # | MVP must demonstrate | Where it is satisfied |
|---|---|---|
| 1 | Discover posts via ≥ 1 authorized source | Hacker News (free), X |
| 2 | Save original post + source URL | `raw_posts.source_url` / `discovered_at` mandatory and immutable |
| 3 | Detect duplicates | Layered dedupe (id, URL, text hash, near-duplicate) |
| 4 | Identify genuine freelance requirements | Triage extraction + code gates |
| 5 | Distinguish freelance vs full-time | `engagement_type` + full-time gate |
| 6 | Classify requested technology | Service categories + required skills |
| 7 | Calculate and explain score | Deterministic formula with per-factor reasons |
| 8 | Individually personalized message | Claim-ledger drafts verified against evidence |
| 9 | Track prospect and outreach status | CRM state machine |
| 10 | Prevent duplicate messages | Unique constraint + at-most-once send protocol |
| 11 | Persistent lead history | Append-only activity log, score versions, raw posts |
| 12 | Run on a recurring schedule | pg-boss cron in the worker |
| 13 | Report errors when a source is unavailable | Health checks, circuit breaker, alerts |
| 14 | Respect platform restrictions and opt-outs | Source policies, suppression list, send-time gate |

## 14. Cost snapshot (monthly, researched prices)
- **X reads:** $15 / $30 / $75 at 100 / 200 / 500 posts per day (suggested cap ≈ $30; new payers can earn up to $70 credits).
- **AI:** ≈ $10–20. **Hacker News, Manual Capture:** $0. **Brave:** $0 inside the $5 credit.
- **Infra:** Supabase Free for dev ($0), **Supabase Pro $25 for production**, one PaaS ≈ $5–10, GitHub Free $0.
- **Total:** ≈ **$30–50** before going live, ≈ **$55–75** in production. "Near-zero" is only achievable by accepting terms/backup/pause risks; the X read cost is the main driver.

## 15. Decisions waiting for you
1. Approve the **scoring weights** (30/25/15/15/10/5).
2. Approve an **X monthly credit budget** (≤ $30 suggested) and "human sends X messages".
3. Approve **one PaaS for web + worker** (or choose Vercel Pro ≈ $20).
4. Approve **Supabase Pro** for production before real outreach data exists.
5. Confirm sending stays **human-approved** until V2, and get **legal review** before any autonomous email.
6. Approve added terminal CRM states and two small additions (`profile_facts`, `worker_heartbeats`).

## 16. Honest limits of the research
Read from official pages: X pricing and automation rules, LinkedIn prohibited-tools page, HN Algolia limits, Upwork automation page, Vercel/Supabase/GitHub/Brave pricing pages. **Secondary sources only:** Reddit shutdown dates (news), Claude API prices (several trackers), legal summaries, hosting prices. **Not checked:** Freelancer.com and HN commercial-reuse terms, Anthropic data-handling and rate limits, error-tracker free tiers. Phase 3 begins with short spikes for these. Readiness for Phase 3: **75 / 100 — conditional go**.

## 17. Files in this folder
```
D:\ai\
├─ LEADCLAW-PROJECT-DETAILS.md          (this file)
└─ docs\architecture\
   ├─ 01-SYSTEM-ARCHITECTURE.md
   ├─ 02-COMPONENT-AND-MODULE-SPECIFICATION.md
   ├─ 03-SOURCE-INTEGRATION-FEASIBILITY.md
   ├─ 04-AI-PROCESSING-ARCHITECTURE.md
   ├─ 05-DATA-FLOW-AND-FAILURE-HANDLING.md
   ├─ 06-TECHNOLOGY-DECISIONS-AND-ADRS.md
   ├─ 07-SECURITY-PRIVACY-AND-AUTOMATION.md
   ├─ 08-INFRASTRUCTURE-AND-DEPLOYMENT.md
   ├─ 09-ARCHITECTURE-ASSUMPTIONS-AND-RISKS.md
   └─ PHASE-2-EXECUTIVE-SUMMARY.md
```
**Phase rule:** Phase 2 is documentation only — no code, no database migrations, no packages, no Phase 3 until you approve.
