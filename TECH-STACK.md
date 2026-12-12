<div align="center">

# LeadClaw AI: Technology Stack

**Every technology, library and tool used to build LeadClaw AI, with its role, the reason it was chosen, and how it is set up.**

</div>

---

## How to read this document

Every entry is labelled so you always know where a choice came from.

| Label | Meaning |
|---|---|
| **Decided** | Chosen and reasoned in the Phase 2 architecture documents (`docs/architecture/`). |
| **Pending approval** | Recommended in Phase 2 but waiting for your explicit approval. |
| **Proposed** | Not specified in the Phase 2 documents. This is a recommendation made while writing this file, to fill a gap. Confirm or replace it before you install it. |
| **Deferred** | Deliberately postponed to a later phase. |

> Versions are intentionally not pinned here. Pin exact versions when you install, commit the lockfile, and confirm each package's current release and license on its official page at that moment. Only two minimums were established by research: **Node.js 22.12 or newer** and **PostgreSQL 13 or newer** (both required by pg-boss).

---

## Contents

1. [Stack at a glance](#1-stack-at-a-glance)
2. [Language, runtime and repository tooling](#2-language-runtime-and-repository-tooling)
3. [Frontend](#3-frontend)
4. [Animation and motion](#4-animation-and-motion)
5. [Web process: the thin backend](#5-web-process-the-thin-backend)
6. [Worker process](#6-worker-process)
7. [Database and data access](#7-database-and-data-access)
8. [AI layer](#8-ai-layer)
9. [External integrations](#9-external-integrations)
10. [Security libraries and practices](#10-security-libraries-and-practices)
11. [Testing](#11-testing)
12. [CI/CD and hosting](#12-cicd-and-hosting)
13. [Observability](#13-observability)
14. [Configuration and environment variables](#14-configuration-and-environment-variables)
15. [Technologies deliberately not used](#15-technologies-deliberately-not-used)
16. [Suggested installation order](#16-suggested-installation-order)
17. [Cost of the stack](#17-cost-of-the-stack)

---

## 1. Stack at a glance

| Layer | Technology | Status |
|---|---|---|
| Language | TypeScript (strict) | Decided |
| Runtime | Node.js 22.12 or newer | Decided |
| Monorepo | pnpm workspaces | Proposed |
| Web framework | Next.js (App Router) | Decided |
| Styling | Tailwind CSS | Decided |
| Component system | shadcn/ui (copied-in components on Radix UI primitives) | Decided |
| Animation | Motion (`motion/react`) plus CSS utilities from `tw-animate-css` | Proposed |
| Forms and validation | React Hook Form with Zod | Proposed |
| Tables | TanStack Table | Proposed |
| Charts | Recharts (through shadcn/ui charts) | Proposed |
| Database | Supabase Postgres | Decided |
| Authentication | Supabase Auth | Decided |
| Data access | Drizzle ORM for typed queries; Supabase CLI for SQL migrations | Proposed |
| Queue and scheduler | pg-boss on Postgres | Decided |
| Worker | Node.js process | Decided |
| AI provider | Anthropic Claude API, behind a provider interface | Decided |
| Email | Gmail API from the user's own mailbox | Decided |
| Notifications | Telegram Bot API and email | Decided |
| Source APIs | Hacker News (Firebase and Algolia), X API v2, Freelancer.com REST (V1) | Decided |
| Testing | Vitest and Playwright | Decided |
| CI/CD | GitHub and GitHub Actions | Decided |
| Hosting | One PaaS for web and worker (Fly.io, Railway or Render) | Pending approval |
| Production database | Supabase Pro | Pending approval |
| Logging | Structured JSON logs | Decided |
| Error tracker and log sink | Not chosen | Deferred |

---

## 2. Language, runtime and repository tooling

### TypeScript (strict mode)

**Decided.** One language across web, worker and shared packages gives shared types between the database, the AI schemas and the UI.

Setup notes:

- Enable `strict`, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`.
- One base `tsconfig` at the repository root, extended by each app and package.
- Project references or workspace-aware type checking so `typecheck` covers every package.

### Node.js 22.12 or newer

**Decided.** pg-boss requires Node 22.12 or newer. Use the same major version locally, in CI and in the container image. Pin it with `.nvmrc` and the `engines` field.

### pnpm workspaces

**Proposed.** The architecture requires one repository with shared packages. pnpm workspaces give strict dependency isolation (a package cannot import something it did not declare), which supports the import rules in the architecture. Turborepo is optional and can be added later if build times justify it.

### Linting and formatting

**Proposed.** ESLint with typescript-eslint, plus Prettier. Required custom rules from the architecture:

| Rule | Purpose |
|---|---|
| No raw SQL outside `packages/db` | Keeps tenant scoping in one place |
| `apps/*` may import packages, never the reverse | Module boundaries |
| `connectors` and `ai` never import each other | Keeps source logic and AI logic separate |
| Only `core` is imported by every package | Pure domain layer |
| Only `packages/ai` may import an LLM SDK | Provider abstraction |

Use `eslint-plugin-boundaries` or `no-restricted-imports` to enforce these.

---

## 3. Frontend

### Next.js with TypeScript

**Decided.** The dashboard, Quick Capture and the opt-out route live here.

- Use the App Router with Server Components by default and Client Components only where interaction needs them.
- Mutations go through Server Actions or REST route handlers, always validated with Zod.
- Run Next.js as a normal Node server (`next start`), not edge-only, so web and worker can share one container image.
- The web process contains **no long-running work**. Anything slow becomes a job row for the worker.

### Tailwind CSS

**Decided.** Utility-first styling. Define design tokens (colors, radii, spacing, type scale) as CSS variables in one place so a light and dark theme are both supported from day one.

### shadcn/ui and Radix UI

**Decided.** Components are copied into the repository rather than installed as a dependency, so there is no component-library lock-in. Radix UI primitives provide accessible dialogs, dropdowns, tabs, tooltips and popovers.

Components the dashboard will need: data table, dialog, sheet, tabs, badge, card, form, select, switch, toast, command palette, skeleton, tooltip and chart.

### Forms: React Hook Form with Zod

**Proposed.** Used for Search settings, Profile settings and the Add Lead box. The same Zod schemas validate on the client and again on the server, so there is a single definition of each input shape.

### Tables: TanStack Table

**Proposed.** The Discover, Qualified leads and Outreach pages are data tables with sorting, filtering and pagination. shadcn/ui's data table is built on TanStack Table.

### Charts: Recharts

**Proposed.** Analytics needs a funnel, trends over time and cost per source. shadcn/ui's chart components wrap Recharts, so styling stays consistent with the rest of the interface.

### Data fetching on the client

**Proposed.** Prefer Server Components and Server Actions. Add TanStack Query only where a page needs polling or optimistic updates (for example the approval queue and the source health tile).

### Typography and fonts

**Proposed.** Load fonts through `next/font` so they are self-hosted and do not block rendering. A modern pairing that suits a data-dense dashboard is Geist Sans for interface text and Geist Mono for IDs, hashes and code. Define the type scale as tokens (display, heading, body, caption, mono) rather than ad hoc sizes.

### Icons in the application UI

**Proposed, and your call.** You asked for no icons in the README, and that is respected. A dashboard usually needs some glyphs (status, sort direction, navigation). If you want a fully icon-free interface, use text labels and badges. If you accept glyphs, use `lucide-react`, which is the shadcn/ui default.

### Progressive Web App (PWA)

**Decided as a feature, library proposed.** Manual Capture needs a **share target** so you can send a post from your phone straight into LeadClaw.

- Web app manifest with a `share_target` entry.
- A service worker for installability and the share handler. Serwist is a maintained option for Next.js.
- The share target posts to an authenticated route that creates a Manual Capture lead.

---

## 4. Animation and motion

> The Phase 2 documents do not name an animation library. The choices below are **proposed** to close that gap. The product is a data-dense dashboard, so animation exists to explain state changes and reduce perceived latency, not to decorate.

### Chosen libraries

| Library | Role | Why |
|---|---|---|
| **Motion** (npm package `motion`, import from `motion/react`; formerly Framer Motion) | Component-level animation: mount and unmount transitions, layout transitions, drawers, list reordering, number and score transitions, gestures | Best React integration, declarative `animate` and `exit` props, `AnimatePresence` for exit animations, layout animations for reordering lists, and built-in reduced-motion support |
| **tw-animate-css** | Utility classes for simple enter, exit and accordion transitions used by shadcn/ui components | Ships with the current shadcn/ui and Tailwind setup, zero JavaScript, runs on the compositor |
| **Plain CSS transitions** | Hover, focus and color changes | No library needed; cheapest option |

Confirm at install time that the current shadcn/ui initialization for your Tailwind version still uses `tw-animate-css`. If it uses a different animation plugin, keep whatever the generator installs.

### Where animation is used

| Surface | Animation | Tool |
|---|---|---|
| Page navigation | Short fade and slight upward shift | Motion |
| Lead list | Staggered entry on first load; smooth reorder when scores change | Motion layout animations |
| Score breakdown | Factor bars grow from zero to value; total counts up | Motion |
| Lead detail | Side sheet slides in and out | shadcn Sheet (Radix, CSS) |
| Approval queue | Approved or rejected card collapses out of the list | Motion `AnimatePresence` |
| Dialogs, popovers, dropdowns, tooltips | Fade and scale | `tw-animate-css` through shadcn/ui |
| Loading states | Skeleton shimmer | CSS |
| Source health tile | Status color transition on change | CSS transitions |
| Toasts | Slide in and out | shadcn toast |
| Funnel and trend charts | Initial draw animation | Recharts built-in |

### Motion rules

1. **Respect reduced motion.** Wrap the app in `MotionConfig` with `reducedMotion="user"` and add a global `prefers-reduced-motion` CSS rule that shortens transitions. This is an accessibility requirement, not a nicety.
2. **Animate only `transform` and `opacity`.** These run on the compositor and do not trigger layout. Avoid animating width, height, top or left on large lists.
3. **Short and consistent.** Define shared duration and easing tokens (for example 150 ms, 220 ms, 320 ms) and reuse them. No one-off timings.
4. **No animation on the critical path of an action.** An approval click updates state immediately; the animation follows.
5. **No scroll-jacking and no autoplay loops** in the authenticated dashboard.
6. **Do not animate data you are reading.** Tables of leads should be readable the instant they render.
7. **Keep Motion out of Server Components.** Only Client Components import `motion/react`. Use the `m` component with `LazyMotion` and `domAnimation` if bundle size becomes a concern.

### Libraries deliberately not used

| Library | Reason |
|---|---|
| GSAP | Powerful but heavier, and its strengths (timelines, scroll scenes) are not needed in a dashboard |
| Three.js, React Three Fiber | No 3D requirement |
| Lottie | No illustrated animations are planned |
| React Spring | Overlaps with Motion; one animation library is enough |

### Optional additions

| Library | Use | When |
|---|---|---|
| AutoAnimate | One-line animation for simple list add and remove | Only if a list does not justify full Motion code |
| Rive or Lottie | Branded empty states or onboarding | Only after the product has users and a design direction |

If a public marketing site for LeadClaw is built later as a SaaS landing page, a richer motion layer (scroll-linked effects, hero sequences) can be added there without affecting the dashboard stack.

---

## 5. Web process: the thin backend

**Decided.** The Next.js server is a backend-for-frontend only: it validates input, authorizes, writes rows and enqueues jobs. It never does slow work and never calls the worker directly.

| Concern | Technology |
|---|---|
| Input validation | Zod on every boundary; reject unknown fields |
| Session and auth | Supabase Auth with `@supabase/supabase-js` and `@supabase/ssr` |
| Authorization | Checked server-side on every mutation; role `owner` now, `member` reserved |
| Database connection | User-scoped, so Row Level Security applies |
| Job creation | Insert a job row (pg-boss send) or change a status; the worker polls |
| Public route | `/u/{token}` for opt-out; signed, expiring, single-purpose token; returns no data |
| Rate limiting | Per-user limits on mutations (a small in-process or database-backed limiter) |

---

## 6. Worker process

**Decided.** An always-on Node.js process that owns everything slow or scheduled.

### pg-boss

The queue and scheduler, backed by Postgres. Provides transactional enqueue, `SKIP LOCKED` job claiming, cron scheduling, retries with backoff, dead-letter queues and unique job keys.

Setup notes:

- Needs a **direct or session-mode** database connection. Transaction-mode pooling is likely unsuitable. Confirm in spike S-3.
- The `pgboss` schema must **not** be exposed through Supabase's REST layer.
- Every job has a deterministic key (`normalize:{raw_post_id}`, `score:{lead_id}:{scoring_version}`) so duplicates collapse.

### Scheduled jobs

| Job | Default cadence |
|---|---|
| X discovery | Every 2 to 4 hours in waking hours, budget-guarded |
| Hacker News discovery | Hourly |
| Freelancer.com discovery (V1) | Every 1 to 2 hours |
| Inbox and Gmail reply sync (V1) | Every 15 minutes |
| Follow-up due check | Every 30 minutes |
| Daily report | Once, at your local morning (IST by default) |
| Retention sweeper | Daily |
| Stale `sending` sweeper | Every 5 minutes |
| Source health probes | Every 15 minutes when a source is degraded |
| Research and verification | On demand, event-driven |

### Worker libraries

| Need | Technology | Status |
|---|---|---|
| Queue | `pg-boss` | Decided |
| Postgres driver | `pg` (used by pg-boss; also by the data layer) | Decided |
| HTTP client | Native `fetch` with an `AbortController` timeout wrapper | Proposed |
| Per-connector rate limiting | A small token-bucket in `packages/connectors` (no external service) | Proposed |
| Circuit breaker | Small in-repo implementation: five consecutive failures open the circuit, probe every 15 minutes | Proposed |
| HTML parsing for company contact pages | `cheerio` | Proposed |
| `robots.txt` parsing | `robots-parser` | Proposed |
| IP range checks for the SSRF guard | `ipaddr.js` | Proposed |
| Near-duplicate detection | In-repo shingling and Jaccard similarity; no library | Proposed |
| MX lookup | Node's built-in `dns` module (no SMTP probing) | Decided |
| Email MIME building | Nodemailer's `MailComposer` (build only, send through Gmail API) | Proposed |

### Worker health

1. Heartbeat row every 30 seconds in `worker_heartbeats`.
2. `/healthz` endpoint checks database reachability and heartbeat freshness; the PaaS restarts on failure.
3. A GitHub Actions watchdog every 15 minutes reads the heartbeat and alerts through Telegram if it is older than 20 minutes.
4. On boot: release expired job locks, move stale `sending` rows to `needs_review`, recompute caps from the database, resume cron.

---

## 7. Database and data access

### Supabase Postgres

**Decided.** The system of record and the queue. Standard Postgres features only, so it stays portable.

| Environment | Plan | Reason |
|---|---|---|
| Local | Supabase CLI local stack in Docker | Free and offline |
| Dev (and staging in MVP) | Supabase Free, second project | Free tier pauses after 7 days idle and has no automatic backups, so it holds test data only |
| Production | Supabase Pro (pending approval) | No pausing, daily backups with 7-day retention |

### Row Level Security from day one

Every tenant table carries `tenant_id` and an RLS policy tying rows to the caller's tenant claim. `activity_logs` is insert-only for application roles. The web process runs as the user and is protected by RLS. The worker uses a privileged connection that bypasses RLS, so every query goes through repositories that **require a tenant argument**, and CI tests prove tenant A cannot read or write tenant B.

### Migrations

Versioned, forward-only SQL in `supabase/migrations/`, applied by the Supabase CLI in CI/CD. Use expand and contract changes (add, backfill, switch, drop later). Never edit an applied migration. Detailed schema is a Phase 3 task.

### Typed data access: Drizzle ORM

**Proposed.** The architecture requires "typed queries" in a `db` package but does not name a library. Drizzle keeps SQL close to the surface, gives full type inference, and works well with plain Postgres.

- SQL migrations from the Supabase CLI remain the **source of truth**. Use Drizzle for typed queries and schema introspection, not as a second migration system.
- Kysely is an equally valid alternative. Pick one and use it everywhere.

### Core entities (19, plus 2 proposed)

`users`, `user_profiles`, `user_services`, `sources`, `source_connections`, `search_queries`, `raw_posts`, `leads`, `lead_scores`, `companies`, `contacts`, `outreach_messages`, `conversations`, `follow_ups`, `activity_logs`, `notifications`, `user_settings`, `suppression_lists`, `integration_events`. Proposed additions: `profile_facts`, `worker_heartbeats`. Full field and uniqueness definitions are in `docs/architecture/06-TECHNOLOGY-DECISIONS-AND-ADRS.md`.

### Constraints that carry the safety guarantees

| Guarantee | Mechanism |
|---|---|
| No duplicate ingestion | Unique `(tenant_id, source, source_item_id)` with `ON CONFLICT DO NOTHING` |
| No duplicate outreach | Partial unique index on `(tenant_id, contact_id, channel, sequence_step)` for statuses `sending`, `sent`, `needs_review` |
| Provenance never lost | `source_url` and `discovered_at` are `NOT NULL` and immutable |
| Immutable audit trail | `UPDATE` and `DELETE` revoked on `activity_logs` |
| Concurrent send cap | Per-tenant advisory lock inside the send-gate transaction |
| Opt-out proof survives deletion | Suppression entries stored as hashes |

---

## 8. AI layer

### Anthropic Claude API

**Decided.** Accessed only through the `packages/ai` provider interface. The `@anthropic-ai/sdk` package is imported nowhere else.

### Model tiers

| Tier | Model ID | Use |
|---|---|---|
| 0 | None | Rules: age, exclusions, duplicates, job-board noise |
| 1 | `claude-haiku-5-5` | Triage and extraction for every post passing Tier 0 |
| 2 | `claude-sonnet-5-5` | Borderline qualification, research summaries, all drafts |
| 3 | `claude-opus-5-5` | Only on a manual "Deep review" button |

Pin model IDs in configuration. Re-run the golden evaluation before changing any of them. Higher-cost model tiers are not used.

### Provider interface

```text
LLMProvider
  complete(request{tier, system, messages, schemaId?, maxTokens, timeoutMs})
     -> {json|text, usage, modelId, requestId}
  estimateCost(usage) -> USD
  capabilities -> {structuredOutput, caching, batch, maxContext}
```

Every call logs `prompt_version`, `schema_id`, token counts and cost. Prompts and JSON schemas are versioned files in the repository.

### Structured outputs

- Use schema-constrained JSON output (the API's `output_config.format`) or strict tool use. This guarantees valid **shape**, not truth.
- Keep schemas inside the supported JSON Schema subset (enums, booleans, nullable strings, arrays). Check the documented limitations in spike S-4.
- Re-validate every response with Zod.
- Verify evidence in code: every quote must be a normalized substring of the post; any email in the output must literally appear in the source text.

### Schemas

| Schema | Tier | Purpose |
|---|---|---|
| `triage_v1` | 1 | Label, intent type, engagement type, service categories, skills, budget, timeline, urgency, organization, payment, contact in post, evidence quotes, certainty |
| `qualify_v1` | 2 | `qualified`, `reject` or `needs_human`, with reasons, disqualifiers and missing information |
| Draft output | 2 | Subject (optional), body, and a claims ledger that ties every statement to a quote or a confirmed profile fact |

### Verifiers (all in code)

1. Every prospect claim has a quote that exists in the post or a stored research excerpt.
2. Every self claim references a user-confirmed `profile_fact_id`.
3. URLs must be on the allowlist (your portfolio URLs and the prospect's own URL).
4. Banned patterns are rejected: guarantees, superlatives, invented metrics, fake familiarity, false urgency, fake "re:" subjects.
5. Channel length limits apply; emails must include sender identity and the opt-out line.
6. Each draft stores model, prompt version, profile version and evidence IDs.

### Cost controls

- A strict Tier 0 filter before any model call.
- Haiku-class by default.
- Batch API (50 percent discount) for non-urgent re-scoring.
- Prompt caching of the profile block.
- A daily AI budget cap: breaching it pauses Tier 2 and Tier 3 and keeps Tier 1.

### Failure behavior

Retry with exponential backoff and jitter, then a circuit breaker. During a sustained outage, posts stay `ai_status = deferred`. There is **no template fallback** that pretends to be personalized; drafting waits for the model.

### Evaluation

A golden set of at least 150 labelled posts. Gates before changing any prompt, model or weight: qualified precision at least 80 percent, true-buyer recall at least 70 percent, zero verifier bypasses on the injection corpus, cost per lead within budget.

---

## 9. External integrations

### Hacker News (MVP, free)

| Item | Detail |
|---|---|
| Access | Official Firebase API (no key) and Algolia HN Search API |
| Limits | Algolia 10,000 requests per hour per IP; Algolia caps about 1,000 hits per query, so slice by time |
| Target | The monthly "Freelancer? Seeking freelancer?" threads plus keyword search |
| Attribution | Algolia requests attribution |
| Deleted items | Firebase `deleted` and `dead` flags are checked before sending |

### X API v2 (MVP, discovery only)

| Item | Detail |
|---|---|
| Access | Official pay-per-use API through the Developer Console |
| Price | $0.005 per post read, $0.010 per user read, 3M reads per billing cycle cap |
| Controls | Daily read budget in posts, `since_id`, precise queries (`lang:`, `-is:retweet`, `-is:reply`, intent phrases), console spending limit as final backstop |
| Rules | No automated unsolicited DMs, no keyword-triggered replies, no scripting the website. A human sends every X message |
| Compliance | Honor deletes, edits and protected status using the batch compliance endpoints |
| Open question | Whether expansions bill as user reads (spike S-1) |

### Manual Capture (MVP, free)

A dashboard Add Lead box and a PWA share target. LeadClaw stores only what you supply, runs the same extraction and scoring, drafts a reply, and **you** post it. LeadClaw never fetches LinkedIn, Reddit or Indie Hackers URLs.

### Gmail API (V1 sending; Inbox source)

| Item | Detail |
|---|---|
| Scopes | `gmail.send` for sending; `gmail.readonly` for reply sync and Inbox alerts (read scopes are restricted) |
| Sending | From your own mailbox, default cap 20 per day, warm-up ramp |
| OAuth for personal use | External app set to In production. In Testing status, refresh tokens expire after 7 days. Unverified apps are capped at 100 users |
| SaaS later | Requires sensitive and restricted scope verification (cost and lead time not yet researched) |
| Token storage | Encrypted at rest in the database with AES-256-GCM |
| Reply detection | Gmail thread and `In-Reply-To`; any inbound reply stops follow-ups |
| Ambiguous sends | Reconcile by searching Sent mail for our Message-ID; otherwise `needs_review` (spike S-2) |
| Recommendation | Custom sending domain with SPF, DKIM and DMARC before sustained outreach |
| Libraries | `googleapis` (or the narrower `@googleapis/gmail`) and `google-auth-library` (proposed) |

### Telegram Bot API

Daily report and alerts (source down, budget at 80 percent, heartbeat lost, `needs_review` items). Use plain `fetch` calls to the Bot API; a framework is unnecessary for send-only use. Restrict to an allowlisted chat ID. Email is the fallback channel.

### Freelancer.com (V1, after terms review)

Official REST API. Output is bid and proposal **drafts** that you submit. Read the developer terms end to end first (spike S-5).

### Brave Search API (V1, pointer-only)

$5 per 1,000 requests with a $5 monthly credit. Used only to locate a qualified lead's company website. Store the URL and your own derived fields, not the results, because the terms reportedly restrict storing and caching.

### Not integrated

LinkedIn automation, Reddit, Upwork (deferred), RSS job boards, scraping vendors and third-party X data resellers.

---

## 10. Security libraries and practices

| Concern | Approach | Status |
|---|---|---|
| Authentication | Supabase Auth, MFA recommended for the owner | Decided |
| Authorization | Server-side checks; RLS on every tenant table | Decided |
| Secrets | PaaS secret store and GitHub encrypted secrets; never in the repository | Decided |
| Token encryption | Node `crypto` with AES-256-GCM; key held in the host secret store | Decided |
| Input validation | Zod on every boundary | Decided |
| SSRF guard | Allow only http and https, resolve DNS, block private, link-local and metadata ranges, cap redirects, size and time, obey `robots.txt` | Decided |
| Header injection | Recipients come only from stored contacts, never from model output; subjects sanitized | Decided |
| XSS | Post text rendered as text; any HTML or Markdown sanitized | Decided |
| Prompt injection | Model has no tools; data-wrapped input; schema-bound output; hidden and control Unicode stripped; injection corpus in CI | Decided |
| Secret scanning | GitHub secret scanning (availability for private repos not verified) | Decided, verify |
| Log hygiene | Scrub tokens, truncate post text, never log full email bodies | Decided |
| Dependency hygiene | Lockfile, exact versions, `pnpm audit` in CI, Dependabot or Renovate updates | Proposed |
| Backups | Encrypted before leaving the database host (age or GPG) | Decided |

---

## 11. Testing

| Layer | Tool | What it covers |
|---|---|---|
| Unit | Vitest | Scoring arithmetic, gates, state machines, normalization, dedupe, verifiers |
| Property tests | Vitest with `fast-check` (proposed) | Score is monotonic in freshness; gates always cap the score |
| Connector contract tests | Vitest with recorded fixtures | The same shared suite runs against every adapter |
| Repository and RLS tests | Vitest against an ephemeral Postgres | Two synthetic tenants; tenant A can never read or write tenant B |
| AI evaluation | Golden set of 150 or more posts, plus an injection corpus | Precision, recall, verifier bypasses, cost per lead |
| End to end | Playwright | Capture, qualify, draft, approve, dry-run send |
| Failure injection | Custom tests | Kill the worker between the Gmail call and the database commit; assert no duplicate and a `needs_review` flag |

---

## 12. CI/CD and hosting

### GitHub and GitHub Actions

**Decided.** Free private repository with 2,000 Actions minutes per month.

| Stage | Trigger | Steps |
|---|---|---|
| CI | Pull request | Locked install, typecheck, lint (including the boundary rules), unit tests, contract tests, RLS tests on ephemeral Postgres, migration dry run, Playwright smoke test of the approval flow |
| CD | Merge to `main` | Build image, migrate and deploy to Dev, manual approval, migrate and deploy to Prod, post-deploy health check |
| Scheduled | Cron | Worker watchdog every 15 minutes; weekly encrypted `pg_dump` |

### Hosting: one PaaS for web and worker

**Pending approval.** One container image with two entrypoints (web and worker). Options:

| Option | Fixed cost per month | Notes |
|---|---|---|
| **One PaaS (Fly.io, Railway or Render)** | About $5 to $10 | Recommended. Always-on worker, no cron limit |
| Vercel Pro plus a worker host | About $25 to $27 | Best Next.js developer experience; costs about $15 to $20 more |
| Single VPS with Docker | About 6 to 10 euros | Cheapest hardware, highest operations burden |
| Vercel Hobby | $0 | Non-commercial only and daily cron only. Not recommended for a business tool |

### Containers

- A multi-stage Dockerfile with two commands: start web, start worker.
- `docker compose` for local development with the Supabase local stack.
- Next.js likely needs at least 512 MB; confirm in spike S-7.

### Migrations in deployment

Applied by the CD job before the new version starts, forward-only. Production credentials never exist on a laptop.

---

## 13. Observability

| Concern | Approach | Status |
|---|---|---|
| Logging | Structured JSON with correlation fields: `tenant_id`, `lead_id`, `job_id`, `connector`, `request_id` | Decided |
| Logger library | `pino` | Proposed |
| Error tracking | Choose after reading current free tiers (Sentry is a common candidate) | Deferred |
| Log sink | Supabase keeps logs for 1 day on Free and 7 days on Pro, so ship logs to an external sink | Deferred |
| Metrics | Derived from the database: jobs per queue, failure rates, cost per source and AI tier, send counts, bounce rate | Decided |
| Alerts | Dead-letter queue above zero, any `needs_review` message, degraded source, budget at 80 percent, rising queue depth | Decided |
| Dashboard | Admin page shows the same indicators | Decided |

---

## 14. Configuration and environment variables

All configuration is validated with Zod at boot and the process refuses to start if anything is missing. Feature flags and kill switches live in the database (`user_settings`), not here.

The names below are **proposed**. A `.env.example` will list names only, never values.

| Variable | Used by | Purpose |
|---|---|---|
| `NODE_ENV` | Both | Environment mode |
| `APP_BASE_URL` | Web | Public URL, used to build opt-out links |
| `SUPABASE_URL` | Both | Supabase project URL |
| `SUPABASE_ANON_KEY` | Web | Public client key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Worker only** | Privileged key; never in a browser bundle |
| `DATABASE_URL` | Both | Pooled connection for the web process |
| `DATABASE_DIRECT_URL` | Worker | Direct or session connection required by pg-boss |
| `ANTHROPIC_API_KEY` | Worker | Claude API; separate key per environment |
| `X_BEARER_TOKEN` | Worker | X API read access |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Web and worker | Gmail OAuth (V1) |
| `TOKEN_ENCRYPTION_KEY` | Worker | AES-256-GCM key for stored OAuth tokens |
| `OPTOUT_SIGNING_SECRET` | Web and worker | Signs opt-out link tokens |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Worker | Reports and alerts |
| `BRAVE_API_KEY` | Worker | Web search pointer lookups (V1) |
| `SENDER_MODE` | Worker | `dry_run` locally, `live` only in production |

---

## 15. Technologies deliberately not used

| Technology | Reason rejected |
|---|---|
| Microservices | No demonstrated need; one developer |
| Redis and BullMQ | Extra service and cost; Postgres already handles the queue |
| MongoDB | Relational data and constraint-based idempotency are the product |
| n8n as the core orchestrator | A second runtime; state split across systems; harder to test |
| LangChain, agent frameworks | Non-determinism and cost; a thin provider interface is enough |
| A single large model for every step | Cost and latency; tiered routing is cheaper and safer |
| Vercel cron as the main scheduler | Daily only on Hobby; unreliable as a core scheduler |
| Scraping vendors for LinkedIn, Reddit or X | Transfers terms risk; conflicts with the no-unauthorized-scraping rule |
| Third-party X data resellers | Outside X terms |
| Autonomous X or LinkedIn messaging | Prohibited by platform rules |
| Guessing email patterns | Unverified contact data is never used |
| Fine-tuned models | No labelled data yet |
| Local models | Operations burden; revisit for Tier 1 only if volume explodes |

---

## 16. Suggested installation order

Follow the MVP slice so each step is demonstrable on its own.

| Step | Install or configure | Demonstrates |
|---|---|---|
| 0 | Approvals and spikes S-1 to S-7 | Facts verified; decisions locked |
| 1 | Node 22.12+, pnpm, Docker, Supabase CLI, Git; repository with workspaces, TypeScript, ESLint, Prettier, Vitest, boundary lint rules | Empty but enforceable skeleton |
| 2 | `packages/core`, `packages/db`, first migrations with RLS and tenant-isolation tests | Safe data layer |
| 3 | `apps/web`: Next.js, Tailwind, shadcn/ui, Supabase Auth, React Hook Form, Zod; Motion and `tw-animate-css` | Sign-in, Profile, Search settings |
| 4 | `apps/worker`, pg-boss, heartbeat, `/healthz` | A scheduled job that runs and reports health |
| 5 | `packages/connectors`: contract suite, Hacker News adapter, Manual Capture | First real leads at zero cost |
| 6 | `packages/ai`: provider interface, `triage_v1`, verifiers, golden set | Extraction and qualification |
| 7 | Pipeline: normalize, dedupe, gates, deterministic score with explanations | Ranked leads with reasons |
| 8 | Lead list and detail with TanStack Table, Recharts and evidence view | The core dashboard |
| 9 | Draft generation with the claim ledger | Verified personalized drafts |
| 10 | CRM statuses, activity log, approval queue, dry-run sender | Acceptance criteria 9 to 11 |
| 11 | Telegram daily report, source health, kill switches | Acceptance criteria 12 to 14 |
| 12 | X connector with budget guard | Second source |
| 13 | CI/CD, container image, PaaS deploy, Supabase Pro | Production readiness |
| 14 (V1) | Gmail OAuth, send gate, reply sync, follow-ups, analytics | Real sending, still human-approved |

---

## 17. Cost of the stack

Researched on 2026-12-12; several prices come from secondary sources and must be re-verified.

| Item | Monthly cost |
|---|---|
| GitHub Free | $0 |
| Supabase Free (Dev) | $0 |
| Supabase Pro (Production) | $25 |
| One PaaS for web and worker | About $5 to $10 |
| Hacker News and Manual Capture | $0 |
| X reads | $15 at 100 posts per day, $30 at 200, $75 at 500 (suggested cap $30) |
| Claude API | About $10 at 6,000 posts per month; about $18 at 10,000 |
| Brave Search (V1) | $0 inside the $5 monthly credit |
| Custom sending domain | About $1 (not researched) |
| Error tracker and log sink | $0 to $10 (not researched) |
| **Total, MVP before going live** | **About $30 to $50** |
| **Total, production** | **About $55 to $85** |

All libraries named in this document are open source and free to use. X reads are the main variable cost; AI is not.

---

<div align="center">

Companion to `README.md`. Detailed reasoning for every decision lives in `docs/architecture/`.

</div>
