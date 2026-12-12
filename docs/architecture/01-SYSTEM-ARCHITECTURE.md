# 01 — System Architecture

| | |
|---|---|
| Phase | 2 — Technical architecture (documentation only; no code, packages or migrations) |
| Status | Draft for human approval |
| Research date | 2026-12-12 (all prices/limits below are "as researched on this date") |
| Evidence labels | **[V]** verified on an official page · **[S]** secondary source only · **[A]** assumption |

## 1. Purpose
Define the simplest technically sound architecture that delivers LeadClaw AI's discover → qualify → research → draft → approve → send → track pipeline at the lowest reasonable cost, while staying inside platform rules.

## 2. Scope
Covers components, responsibilities, communication, trust boundaries and deployment shape. Module detail is in `02`, sources in `03`, AI in `04`, flows in `05`, ADRs in `06`, security in `07`, infra/cost in `08`, risks in `09`.

## 3. Headline decisions
| ID | Decision | Why (short) |
|---|---|---|
| D-01 | **Modular monolith**: one repo, shared packages, **two processes** (web, worker) | One developer; no demonstrated need for services |
| D-02 | **PostgreSQL is both system of record and job queue** (pg-boss) | Transactional enqueue, no Redis bill, crash-safe |
| D-03 | **Deterministic code decides** permissions, dedupe, scoring arithmetic, scheduling and sending; **AI only extracts/classifies/drafts** | Explainability, testability, safety |
| D-04 | **Source access only via official APIs, user-initiated capture, or the user's own mailbox.** LinkedIn and Reddit are *not* automated | Verified platform restrictions (see `03`) |
| D-05 | **Human approval for every outbound message** in MVP and V1; autonomous sending deferred to V2 and per-channel | X/LinkedIn rules, email law, reputation risk |
| D-06 | **AI provider interface** with tiered routing (no-AI filter → cheap model → stronger model only when needed) | Cost control, no lock-in |
| D-07 | **Multi-tenant-ready from day 1** (`tenant_id` + RLS) but single-user in MVP | Cheap now, painful to retrofit |
| D-08 | **Web + worker hosted on one PaaS** (not Vercel + separate host) — *needs approval, see `08`* | Vercel Hobby is non-commercial [V]; Hobby cron is once/day [V] |

## 4. Diagrams

### 4.1 High-level architecture
```mermaid
flowchart LR
  subgraph Client["User device"]
    UI["Dashboard + Quick Capture (PWA)"]
  end
  subgraph Web["Web process - Next.js"]
    API["Server Actions / API routes"]
    SESS["Session + authorization"]
  end
  subgraph Worker["Worker process - Node.js"]
    SCHED["Scheduler (pg-boss cron)"]
    DISC["Discovery"]
    PIPE["Normalize, Dedupe, AI extract, Qualify, Score"]
    RES["Prospect research + contact verification"]
    GEN["Outreach generation"]
    SEND["Outreach sender (approved only)"]
    SYNC["Reply sync + follow-ups"]
    NOTE["Notifications + reports"]
  end
  subgraph Data["Supabase"]
    PG[("Postgres: app tables, RLS, queue schema")]
    AUTH["Supabase Auth"]
  end
  subgraph Ext["External services"]
    SRC["X API, HN API, Freelancer API"]
    LLM["Claude API"]
    GM["Gmail API"]
    TG["Telegram Bot API"]
  end
  UI --> API
  UI --> AUTH
  API --> PG
  API -. "enqueue job rows" .-> PG
  SCHED --> PG
  DISC --> SRC
  PIPE --> LLM
  GEN --> LLM
  SEND --> GM
  SYNC --> GM
  NOTE --> TG
  Worker --> PG
```

### 4.2 Component-level architecture
```mermaid
flowchart TB
  subgraph Repo["Single repository"]
    subgraph Apps["Deployables"]
      WEB["apps/web"]
      WRK["apps/worker"]
    end
    subgraph Pkgs["Shared packages"]
      CORE["core: domain rules, state machines, policy engine, scoring arithmetic"]
      CONN["connectors: one adapter per source + SourcePolicy"]
      AIP["ai: provider interface, prompts, JSON schemas, verifiers"]
      DB["db: typed queries, repositories, tenant scoping"]
      OBS["observability: logger, error reporting, metrics"]
    end
  end
  WEB --> CORE
  WEB --> DB
  WRK --> CORE
  WRK --> CONN
  WRK --> AIP
  WRK --> DB
  CONN --> CORE
  AIP --> CORE
  DB --> CORE
  WEB --> OBS
  WRK --> OBS
```
Rule: `apps/*` may import packages; packages never import apps; `connectors` and `ai` never import each other; only `core` is imported by everything.

### 4.3 Deployment architecture (recommended MVP)
```mermaid
flowchart LR
  DEV["Developer laptop: Supabase CLI local stack + mock connectors"]
  GH["GitHub: repo + Actions CI"]
  subgraph Prod["Production"]
    HOST["One PaaS app (Fly.io or Railway): 2 processes from 1 image - web and worker"]
    SBP[("Supabase project")]
  end
  subgraph Dev["Dev / staging"]
    SBD[("Second Supabase project (Free)")]
  end
  DEV --> GH
  GH -- "deploy on main" --> HOST
  GH -- "migrations" --> SBP
  GH -- "migrations on PR merge" --> SBD
  HOST --> SBP
  HOST --> EXT["Claude, X, HN, Freelancer, Gmail, Telegram"]
  GH -. "cron watchdog + weekly encrypted pg_dump" .-> SBP
```

## 5. Component responsibilities
| Component | Why it exists | Runs in |
|---|---|---|
| Frontend (Next.js + TS) | Single dashboard for review/approval, config, capture | web |
| Authentication | Identify the user; issue JWT consumed by RLS | Supabase Auth |
| API layer | Validate input (Zod), authorize, write rows, enqueue jobs | web |
| Business logic (`core`) | Pure functions + state machines; unit-testable without I/O | shared |
| Discovery engine | Turn saved searches into connector calls on a schedule, within budgets | worker |
| Connector framework | Uniform interface + per-source policy (retention, auto-send allowed, rate limits) | worker |
| AI processing engine | Provider abstraction, prompts, structured outputs, evidence verifier | worker |
| Lead qualification / scoring | Gate + explainable score from extracted facts | worker |
| Prospect research | Find *publicly listed* contact routes with provenance | worker |
| Outreach engine | Draft, claim-verify, queue for approval, send once | worker (+ approval in web) |
| Follow-up engine | Reply detection, stop-on-reply, reminder drafts | worker |
| Scheduler & queue | pg-boss cron + jobs with retries/backoff/dead letters | worker + Postgres |
| Notification system | Daily report + alerts (Telegram/email) | worker |
| Monitoring & logging | Structured logs, error reporting, worker heartbeat | both |

## 6. Communication patterns
- **Browser → web**: HTTPS, session cookie/JWT; mutations via Server Actions or REST routes.
- **Web → DB**: user-scoped connection so **RLS applies**.
- **Web → worker**: *never direct*. Web inserts a job row (or just changes a status); worker polls Postgres. This removes a network hop and an auth surface.
- **Worker → DB**: service-role/direct connection (**bypasses RLS**), so tenant scoping is enforced in the `db` package and by tests (see `07`).
- **Worker → externals**: HTTPS through per-connector rate limiters, timeouts and circuit breakers.
- **No inbound webhooks in MVP** (polling only). X Activity API webhooks exist but are billed per event [V]; revisit later.
- **One public unauthenticated route** is required: signed-token opt-out link (`/u/{token}`).

## 7. Trust boundaries
| ID | Boundary | Control |
|---|---|---|
| TB1 | Browser ↔ Web | Auth, CSRF-safe mutations, input validation, rate limits |
| TB2 | Web ↔ DB | RLS on every tenant table |
| TB3 | Worker ↔ DB | Service role; tenant scoping in code; no raw SQL outside `db` |
| TB4 | External content → system | **All source text is untrusted** (prompt injection, HTML, tracking links); AI has no tools |
| TB5 | System → LLM provider | Minimize personal data sent; log what is sent; provider data terms *not verified in this research* |
| TB6 | System → Gmail | OAuth refresh token = highest-impact secret; encrypted at rest; send-time policy gate |
| TB7 | Internet → opt-out route | Signed, expiring, single-purpose token; no data returned |

## 8. Assumptions and limitations
- [A] One active user for MVP; ≤ ~20 outbound emails/day; ≤ ~200 X post reads/day (budget cap).
- [A] User sends from their own Google mailbox (no custom sending domain in MVP).
- Platform terms can change without notice (Reddit changed three times in 2025–26); every connector carries a `SourcePolicy` that can be switched off instantly.
- No LinkedIn/Reddit automation means **some high-intent leads will only arrive via manual capture**. That is a deliberate trade-off.

## 9. Alternatives considered (details in `06`)
Microservices; Redis/BullMQ; MongoDB; serverless-only (Vercel cron); n8n as orchestrator; separate AI "agent" framework. All rejected for MVP.

## 10. Risks
Platform-term drift (High) · X read cost overrun (High, mitigated by hard budget) · Gmail OAuth friction (Medium) · Worker unreliability on free schedulers (Medium) · Prompt injection through captured posts (Medium). Full register: `09`.

## 11. Open questions (need approval — also in `PHASE-2-EXECUTIVE-SUMMARY.md`)
1. Approve D-08 (single PaaS for web+worker instead of Vercel)?
2. Approve a monthly X credit budget (suggested ≤ $30)?
3. Is the product used to earn revenue (affects Vercel Hobby eligibility)? Assumed **yes**.

## 12. References
- X pricing (fetched) https://docs.x.com/x-api/getting-started/pricing.md · Vercel Hobby https://vercel.com/docs/plans/hobby · Vercel cron https://vercel.com/docs/cron-jobs/usage-and-pricing · pg-boss https://github.com/timgit/pg-boss
