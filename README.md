<div align="center">

# LeadClaw AI

**Find the people who are already looking for a developer. Qualify them, understand them, and reach them with a message that is actually about them.**

A personal AI agent and dashboard for freelance developers, built to grow into a multi-user SaaS.

`Status: Phase 3 foundation scaffolded (no product features yet)`  |  `Architecture: docs/architecture`

</div>

---

## Contents

1. [Overview](#1-overview)
2. [The problem](#2-the-problem)
3. [Core idea: buying intent, not job ads](#3-core-idea-buying-intent-not-job-ads)
4. [How it works](#4-how-it-works)
5. [Architecture](#5-architecture)
6. [Repository layout](#6-repository-layout)
7. [Lead sources](#7-lead-sources)
8. [AI approach and lead scoring](#8-ai-approach-and-lead-scoring)
9. [Outreach and safeguards](#9-outreach-and-safeguards)
10. [CRM and follow-ups](#10-crm-and-follow-ups)
11. [Dashboard](#11-dashboard)
12. [Releases and acceptance criteria](#12-releases-and-acceptance-criteria)
13. [Getting started](#13-getting-started)
14. [Cost](#14-cost)
15. [Security, privacy and compliance](#15-security-privacy-and-compliance)
16. [Project status and open decisions](#16-project-status-and-open-decisions)
17. [Documentation map](#17-documentation-map)

---

## 1. Overview

LeadClaw AI watches permitted sources for people and businesses that publicly say they need a developer. For each post it decides whether it is a genuine, paid buying opportunity, finds a lawful public way to contact the author, writes an individually personalized pitch, and tracks the lead through a CRM until it is won, lost or closed.

| | |
|---|---|
| **Product type** | Personal AI agent, SaaS-ready web application |
| **Primary interface** | Web dashboard (installable as a PWA for phone capture) |
| **First deployment** | One user, personal use |
| **Long-term direction** | Multi-user SaaS for other freelancers |
| **Initial market** | India and international |
| **Design stance** | Human approves every outbound message until V2 |

### What the first user offers

Website development, React.js and Next.js, MERN stack, Node.js backends, WordPress, Shopify, AI integrations and LLM chatbots, and mobile apps. The user's profile (skills, portfolio, minimum budget, countries, availability, tone) is stored as confirmed facts so the AI can only claim things that are true.

---

## 2. The problem

Finding freelance clients is manual and repetitive. You search X, LinkedIn and Reddit for phrases like "looking for a website developer", open each post, judge whether it is recent and relevant, find the author's company and contact route, write a personal message, send it, log it in a spreadsheet, and remember to follow up.

LeadClaw automates the repeatable parts and puts every qualified opportunity in one dashboard, with the evidence next to it.

---

## 3. Core idea: buying intent, not job ads

The system looks for people who **recently expressed intent to hire, outsource or buy development work**:

- A founder who needs an MVP.
- An owner who wants a website redesign.
- An HR contact looking for a freelance developer.
- An agency searching for a white-label partner.
- Anyone asking for a React, Next.js, Shopify, WordPress or AI chatbot developer.

It must recognise intent even without hiring keywords ("Can anyone recommend a developer?", "Our current developer is unavailable") and it must tell a **freelance project** apart from a **full-time vacancy**.

---

## 4. How it works

```
Source discovery
  -> Raw collection
  -> Normalization
  -> Deduplication
  -> AI extraction
  -> Qualification
  -> Scoring
  -> Prospect research
  -> Contact verification
  -> Personalized drafts
  -> HUMAN APPROVAL
  -> Permitted sending
  -> Reply tracking
  -> Follow-ups
  -> Analytics
```

Two principles run through every stage:

> **The language model extracts and drafts. Code calculates and decides.**
> Gates, scores, deduplication, scheduling and sending are deterministic and testable. The model never takes an action.

> **Nothing leaves the system without a human.**
> Every message passes an approval step bound to a content hash, then a send-time gate that can still block it.

---

## 5. Architecture

LeadClaw is a **modular monolith**: one TypeScript repository, two processes, shared packages. There are no microservices, no Redis and no agent frameworks.

```mermaid
flowchart LR
  subgraph Client["User device"]
    UI["Dashboard + Quick Capture (PWA)"]
  end
  subgraph Web["Web process - Next.js"]
    API["Server Actions / API routes"]
  end
  subgraph Worker["Worker process - Node.js"]
    SCHED["Scheduler (pg-boss cron)"]
    DISC["Discovery"]
    PIPE["Normalize, dedupe, extract, qualify, score"]
    RES["Research + contact verification"]
    GEN["Outreach generation"]
    SEND["Sender (approved only)"]
    SYNC["Reply sync + follow-ups"]
    NOTE["Notifications + reports"]
  end
  subgraph Data["Supabase"]
    PG[("Postgres: tables, RLS, queue")]
    AUTH["Supabase Auth"]
  end
  subgraph Ext["External services"]
    SRC["X, Hacker News, Freelancer.com"]
    LLM["Claude API"]
    GM["Gmail API"]
    TG["Telegram Bot API"]
  end
  UI --> API
  UI --> AUTH
  API --> PG
  SCHED --> PG
  DISC --> SRC
  PIPE --> LLM
  GEN --> LLM
  SEND --> GM
  SYNC --> GM
  NOTE --> TG
  Worker --> PG
```

### Key decisions

| ID | Decision | Reason |
|---|---|---|
| D-01 | One repository, two processes (web and worker) | One developer, no proven need for services |
| D-02 | Postgres is both the database and the job queue (pg-boss) | Transactional enqueue, no Redis bill, crash-safe |
| D-03 | Code decides, AI only extracts and drafts | Explainability and testability |
| D-04 | Official APIs, user-initiated capture, or the user's own mailbox only | Platform terms; no scraping |
| D-05 | Human approval for every outbound message in MVP and V1 | Platform rules, email law, reputation |
| D-06 | AI provider interface with tiered model routing | Cost control and no lock-in |
| D-07 | Multi-tenant ready from day one (`tenant_id` plus Row Level Security) | Retrofitting isolation is expensive |
| D-08 | Web and worker on one small PaaS | Vercel Hobby is non-commercial and limited to daily cron (needs your approval) |

### Communication rules

- The browser talks to the web process only. The web process never calls the worker directly; it writes a job row to Postgres and the worker picks it up.
- The web process connects as the user, so Row Level Security applies. The worker uses a privileged connection, so tenant scoping is enforced in the `db` package and by tests.
- All text from sources is untrusted data. The AI has no tools.
- There is exactly one public unauthenticated route: the signed opt-out link `/u/{token}`.

---

## 6. Repository layout

A pnpm monorepo. The scaffold exists; the packages contain foundations and interfaces only, not product features.

```
.
  apps/
    web/            Next.js App Router dashboard and thin API layer
    worker/         Node.js worker: pg-boss queue, scheduler, pipelines (skeleton)
  packages/
    core/           Domain types, env validation (Zod), scoring tiers
    connectors/     Connector and SourcePolicy interfaces (no adapters yet)
    ai/             LLMProvider interface and Anthropic provider
    db/             Drizzle client factory, schema (empty), tenant-scoped repositories later
    observability/  Pino structured logger
  supabase/
    config.toml
    migrations/     Versioned, forward-only SQL
  docs/             Architecture and setup documents
  scripts/          Helper scripts
  .github/workflows/ CI
```

**Import rules, enforced by lint**

- `apps/*` may import packages. Packages never import apps.
- `connectors` and `ai` never import each other.
- Only `core` is imported by everything.
- No raw SQL outside `db`.

For a solo build, modules M8 (normalization), M9 (deduplication), M11 (qualification) and M12 (scoring) ship together as one `pipeline` package. The contracts stay separate.

---

## 7. Lead sources

Source access was researched on 2026-12-12. Platform terms change often, so every connector declares a `SourcePolicy` that can be switched off instantly.

| Source | Verdict | Reason |
|---|---|---|
| **Hacker News** | MVP, integrate | Free official APIs; the monthly "Freelancer? Seeking freelancer?" threads hold real buyers |
| **X (Twitter)** | MVP, discovery only | Pay-per-use API at $0.005 per post read. Automated unsolicited DMs and replies are prohibited, so a human sends |
| **Manual Capture** | MVP, integrate | You paste a URL or text; AI qualifies and drafts; you send. Safely covers LinkedIn, Reddit, Indie Hackers |
| **Freelancer.com** | V1, after terms review | Official REST API; outputs are bid drafts you submit |
| **Inbox alerts** | V1 | Parses job-alert emails delivered to your own mailbox |
| **Brave web search** | V1, pointer-only | Terms reportedly restrict storing results |
| **Company websites** | V1, research stage only | Polite fetch of contact pages for already-qualified leads |
| **LinkedIn** | No automation | User Agreement bans bots and third-party copying; no post-search API |
| **Reddit** | Excluded for now | Self-service API closed; RSS ended; public API ends March 2027 |
| **Upwork** | Deferred | Scraping and watcher bots banned; API needs approval |
| **RSS job boards** | Excluded | Mostly employment, weak intent, some forbid storage |

### Connector contract

Every source implements the same interface so the core never has source-specific branches:

```text
SourceConnector
  healthCheck()          -> ok | degraded | down
  checkRateLimit()       -> remaining, resetAt, budgetRemaining
  search(spec, cursor?)  -> Page<RawItem>
  fetchItem(ref)         -> RawItem | Gone
  checkAvailability(refs)
  normalize(raw)         -> NormalizedPost

SourcePolicy
  allowedUses, autoSendAllowed, contentStorage (full | excerpt | pointer),
  retentionDays, mustHonorDeletes, aiTrainingAllowed, attribution, dailyBudget
```

Errors map to a fixed taxonomy: `RateLimited`, `AuthExpired`, `BudgetExhausted`, `PolicyBlocked`, `Transient`, `Permanent`, `SchemaDrift`.

---

## 8. AI approach and lead scoring

### Tiered routing

| Tier | Model class | Used for |
|---|---|---|
| 0 | No AI | Age, exclusions, duplicates, job-board noise |
| 1 | Haiku-class (`claude-haiku-5-5`) | Triage and extraction for every post that passes Tier 0 |
| 2 | Sonnet-class (`claude-sonnet-5-5`) | Borderline leads, research summaries, all drafts |
| 3 | Opus-class (`claude-opus-5-5`) | Only when you press "Deep review" |

### Safeguards on every AI result

- Structured JSON output with evidence quotes, re-validated with Zod.
- Code verifies every quote is a real substring of the post.
- Every draft statement about the prospect cites a quote; every statement about you cites a confirmed `profile_fact_id`.
- Links are limited to an allowlist. Guarantees, superlatives, invented metrics and false urgency are rejected.
- Post text is wrapped as quoted data; the model has no tools, so prompt injection cannot trigger an action.

### Scoring (0 to 100, always explained)

```
score = 30 x intent + 25 x fit + 15 x freshness + 15 x contactability
      + 10 x clarity + 5 x commercial signal
```

Each factor is a value between 0 and 1, calculated in code. These weights are a recommendation that needs your approval, because your two source documents disagree.

| Tier | Score |
|---|---|
| High | 80 to 100 |
| Medium | 60 to 79 |
| Low | 40 to 59 |
| Archive | Below 40 |

**Hard gates cap the score.** Full-time vacancies, promotions, spam and unrelated or generic posts can never exceed 39. Intent below early-stage caps at 59. Unpaid work is capped when you have excluded it. Every score stores a reason per factor, plus the scoring and model versions.

---

## 9. Outreach and safeguards

### Modes

| Mode | Behaviour | Availability |
|---|---|---|
| Manual | Drafts only | MVP |
| Semi-automatic | Send after your approval | Default for MVP and V1 |
| Autonomous | Email only, behind gates, after legal review | V2 |

### Channels

Email through the Gmail API from your own mailbox (default cap of 20 per day), X (a human sends), LinkedIn (a human sends), Reddit and other platforms (a human posts), contact forms, and marketplace proposals (a human submits).

### Non-negotiable safeguards

- Global pause and per-source pause, effective within 30 seconds.
- Per-channel daily and hourly limits with a warm-up ramp.
- Permanent suppression list, stored as hashes.
- Opt-out handling through a signed link and reply keywords, checked at send time.
- Bounce tracking and an immutable audit trail.
- **At-most-once sending.** After a crash or ambiguous result a message is marked `needs_review` and is never blindly resent.
- No repeated contact after a decline. No guessed email addresses.
- A jurisdiction gate for CAN-SPAM, UK PECR and GDPR, EU rules, Canada CASL, and India DPDP. This is not legal advice.

### The send-time gate

All of the following must pass inside one database transaction: global pause off, source and channel not paused, daily cap not reached, contact not suppressed, no earlier message for the same contact, channel and step, jurisdiction satisfied, lead still open, and the approved content hash still matches.

---

## 10. CRM and follow-ups

```mermaid
stateDiagram-v2
  [*] --> Discovered
  Discovered --> Rejected
  Discovered --> Qualified
  Qualified --> ContactResearched
  ContactResearched --> Drafted
  Drafted --> Approved
  Approved --> Sent
  Sent --> AwaitingResponse
  AwaitingResponse --> Interested
  AwaitingResponse --> Declined
  AwaitingResponse --> Stale
  Interested --> ProposalSent
  ProposalSent --> Won
  ProposalSent --> Lost
  Qualified --> SourceGone
  Drafted --> SourceGone
```

- Any inbound reply cancels all pending follow-ups for that contact in the same transaction.
- At most two follow-ups, spaced at least four days apart by default, each drafted and approved by you.
- Full conversation history is kept. `Declined`, `Stale` and `SourceGone` are proposed terminal states that need your approval.

---

## 11. Dashboard

| Page | Purpose |
|---|---|
| Overview | Funnel, today's activity, attention items |
| Discover | Everything found, including rejected posts and reasons |
| Qualified leads | Ranked list with score tier |
| Lead details | Evidence quotes, score breakdown, contacts, drafts, history |
| Outreach | Approval queue and sent messages |
| CRM pipeline | Status board |
| Follow-ups | Due and scheduled nudges |
| Search settings | Add a keyword with no code: pick sources, maximum post age, minimum score |
| Profile settings | Skills, services, portfolio, tone, signature, opt-out footer |
| Analytics | Funnel, qualification precision, cost per qualified lead |
| Admin | Source health, budgets, kill switches, dead-letter queue, audit viewer |

A daily report is delivered by Telegram or email.

---

## 12. Releases and acceptance criteria

| Release | Scope |
|---|---|
| **MVP** | Manual Capture, Hacker News, X discovery, AI scoring, dashboard, personalized drafts, CRM |
| **V1** | Gmail sending and reply tracking, follow-ups, analytics, Freelancer.com, Inbox alerts, Brave |
| **V2** | More authorized sources, deeper research, optional autonomous email |

### MVP must demonstrate

| # | Criterion | Satisfied by |
|---|---|---|
| 1 | Discover posts via at least one authorized source | Hacker News, X |
| 2 | Save original post and source URL | `raw_posts.source_url` and `discovered_at`, mandatory and immutable |
| 3 | Detect duplicates | Layered dedupe: id, URL, text hash, near-duplicate |
| 4 | Identify genuine freelance requirements | Triage extraction plus code gates |
| 5 | Distinguish freelance from full-time | `engagement_type` and the full-time gate |
| 6 | Classify requested technology | Service categories and required skills |
| 7 | Calculate and explain score | Deterministic formula with per-factor reasons |
| 8 | Individually personalized message | Claim-ledger drafts verified against evidence |
| 9 | Track prospect and outreach status | CRM state machine |
| 10 | Prevent duplicate messages | Unique constraint and at-most-once protocol |
| 11 | Persistent lead history | Append-only activity log, score versions, raw posts |
| 12 | Run on a recurring schedule | pg-boss cron in the worker |
| 13 | Report errors when a source is unavailable | Health checks, circuit breaker, alerts |
| 14 | Respect platform restrictions and opt-outs | Source policies, suppression list, send-time gate |

### Recommended MVP build slice

1. Auth, profile and search settings.
2. Manual Capture and the Hacker News connector.
3. Normalize, deduplicate, triage and score with explanations.
4. Lead list and detail with evidence.
5. Draft generation with verifiers.
6. CRM statuses and activity log.
7. pg-boss schedule, source health and daily Telegram report.
8. X connector with budget guard.
9. Approval and a dry-run sender. Gmail sending moves to V1.

---

## 13. Getting started

> The foundation is scaffolded. See `docs/setup/getting-started.md` for the exact commands and what has and has not been verified.

### Prerequisites

| Requirement | Notes |
|---|---|
| Node.js 22.12 or newer | Required by pg-boss |
| A package manager | pnpm is recommended for a workspace monorepo |
| Docker Desktop | Runs the local Supabase stack and the compose setup |
| Supabase CLI | Local development and migrations |
| Git and a GitHub account | Repository and Actions CI |
| Anthropic API key | Separate key per environment, with a spending limit |
| X developer account | Pay-per-use credits and a console spending limit (use a small limit while developing) |
| Google Cloud project | OAuth client for Gmail (V1) |
| Telegram bot token | Daily report and alerts |

### Local development shape

- Supabase CLI local stack in Docker.
- Web and worker started together with `docker compose`.
- **Mock connectors with recorded fixtures**, so no real API is called by default.
- The sender runs in **dry-run mode**: it writes a file and never calls Gmail.
- Two synthetic tenants for isolation testing.
- Production credentials never exist on a laptop.

### Configuration

Configuration is read from environment variables and validated with Zod at boot; the app refuses to start with missing or invalid values. A `.env.example` will list names only. Feature flags and kill switches live in the database, not in environment variables.

### First step before any code

Complete the approvals and spikes listed in [section 16](#16-project-status-and-open-decisions).

---

## 14. Cost

Prices were researched on 2026-12-12. Several come from secondary sources and must be re-verified on official pages during Phase 3.

| Scenario | Fixed | Variable | Total per month |
|---|---|---|---|
| Prototype (Vercel Hobby, Supabase Free) | $0 | X $15 and AI $5 | About $20, with terms and backup risk |
| MVP before going live | $5 to $10 | X $15 to $30 and AI $10 | About $30 to $50 |
| Production (one PaaS and Supabase Pro) | $30 to $35 | X $15 to $30 and AI $10 to $18 | About $55 to $85 |

X reads are the largest variable cost: $0.005 per post, which is $15, $30 or $75 per month at 100, 200 or 500 posts per day. The suggested hard cap is $30 per month. Hacker News and Manual Capture are free.

---

## 15. Security, privacy and compliance

| Area | Approach |
|---|---|
| Authentication | Supabase Auth, MFA recommended, server-side authorization on every mutation |
| Tenant isolation | `tenant_id` plus RLS on every tenant table; CI tests with two synthetic tenants |
| Secrets | Host secret store and GitHub encrypted secrets; OAuth tokens encrypted with AES-256-GCM before storage |
| Input safety | Zod on every boundary, SSRF guard on server-side fetches, XSS-safe rendering, sanitized headers |
| AI threats | No tools for the model, evidence verification, URL allowlist, human approval |
| Audit | Append-only `activity_logs`, including blocked sends |
| Retention | Non-qualified raw posts 30 days, qualified source text 180 days, activity logs 24 months, suppression hashes kept indefinitely |
| Public contact data | Only published or self-posted contact routes, always with source URL and confidence; never guessed |

Legal baselines for email are summarized in `docs/architecture/07-SECURITY-PRIVACY-AND-AUTOMATION.md`. Have a qualified lawyer review them before enabling anything beyond human-approved email.

---

## 16. Project status and open decisions

**Phase 3 has started with the foundation only.** The scaffold exists (monorepo, tooling, interfaces); no product features, migrations or integrations are implemented. The decisions below are still open and several affect later work.

Readiness for Phase 3: **75 out of 100, conditional go.**

### Decisions waiting for you

1. Approve the scoring weights 30 / 25 / 15 / 15 / 10 / 5.
2. Approve an X monthly budget (suggested at most $30) and the rule that a human sends X messages.
3. Approve one PaaS for web and worker (Fly.io, Railway or Render), or choose Vercel Pro.
4. Approve Supabase Pro for production before real outreach data exists.
5. Accept Manual Capture only for LinkedIn and Reddit.
6. Confirm sending stays human-approved until V2, with legal review before any autonomous email.
7. Approve the added terminal CRM states and the entities `profile_facts` and `worker_heartbeats`.
8. Choose target countries for the first 90 days.

### Spikes before feature work (each half a day or less)

| Spike | Question |
|---|---|
| S-1 | How does X bill search with `expansions=author_id`? |
| S-2 | Can Gmail reconcile an ambiguous send reliably? |
| S-3 | How does pg-boss behave on Supabase connection modes? |
| S-4 | Anthropic structured-output limits, latency, rate limits, data terms |
| S-5 | Freelancer.com and Hacker News terms, read end to end |
| S-6 | Label a golden set of 150 posts for baseline precision and recall |
| S-7 | Next.js plus worker memory footprint |

---

## 17. Documentation map

| File | Contents |
|---|---|
| `README.md` | This document |
| `TECH-STACK.md` | Every technology, library and tool, with role, reason and setup notes |
| `LEADCLAW-PROJECT-DETAILS.md` | Single-file project description |
| `docs/architecture/PHASE-2-EXECUTIVE-SUMMARY.md` | Final review, rejected alternatives, readiness score |
| `docs/architecture/01-SYSTEM-ARCHITECTURE.md` | Components, diagrams, trust boundaries |
| `docs/architecture/02-COMPONENT-AND-MODULE-SPECIFICATION.md` | The 21 modules |
| `docs/architecture/03-SOURCE-INTEGRATION-FEASIBILITY.md` | Source research and connector design |
| `docs/architecture/04-AI-PROCESSING-ARCHITECTURE.md` | Schemas, routing, scoring, verifiers |
| `docs/architecture/05-DATA-FLOW-AND-FAILURE-HANDLING.md` | Pipelines, state machines, idempotency |
| `docs/architecture/06-TECHNOLOGY-DECISIONS-AND-ADRS.md` | Data entities and 14 decision records |
| `docs/architecture/07-SECURITY-PRIVACY-AND-AUTOMATION.md` | Security, legal baseline, automation levels |
| `docs/architecture/08-INFRASTRUCTURE-AND-DEPLOYMENT.md` | Environments, CI/CD, cost |
| `docs/architecture/09-ARCHITECTURE-ASSUMPTIONS-AND-RISKS.md` | Assumptions, risks, spikes |

---

<div align="center">

LeadClaw AI. Built for one developer first, designed so it can serve many.

</div>
