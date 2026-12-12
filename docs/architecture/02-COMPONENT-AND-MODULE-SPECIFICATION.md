# 02 — Component and Module Specification

| | |
|---|---|
| Status | Draft for approval · Research date 2026-12-12 |
| Placement key | **W** = web app · **K** = background worker · **S** = shared library |

## 1. Purpose
Give every module a single responsibility, explicit inputs/outputs, business rules, data ownership, failure behaviour, security notes and test requirements, so Phase 3 can be built without architectural guesswork.

## 2. Scope
21 modules (the minimum list from the Phase 2 brief). Entities named here are defined conceptually in `06`.

## 3. Placement summary
| Module | Where | | Module | Where |
|---|---|---|---|---|
| 1 User & auth | W | | 12 Lead scoring | K (+S) |
| 2 Profile & service config | W | | 13 Prospect research | K |
| 3 Source management | W | | 14 Contact verification | K |
| 4 Search query management | W | | 15 Outreach generation | K |
| 5 Discovery engine | K | | 16 Approval & sending | W (approve) + K (send) |
| 6 Connector framework | S (used by K) | | 17 Conversation management | W (view) + K (sync) |
| 7 Raw post ingestion | K | | 18 Follow-up scheduling | K |
| 8 Normalization | K (+S) | | 19 Notifications | K |
| 9 Deduplication | K (+S) | | 20 Analytics | K (rollups) + W (views) |
| 10 AI extraction | K | | 21 Admin & monitoring | W (UI) + K (heartbeat) |
| 11 Lead qualification | K | | | |

## 4. Module specifications

### M1 — User and authentication (W)
- **Purpose:** identify the user and resolve `tenant_id`. **Responsibilities:** sign-in, session, role (`owner` only in MVP; `member` reserved), account deletion.
- **Inputs:** credentials/magic link. **Outputs:** JWT with `sub`, `tenant_id`.
- **Rules:** every tenant row carries `tenant_id`; roles checked server-side. **Deps:** Supabase Auth. **Entities:** `users`, `user_settings`.
- **API:** `/auth/*`. **Errors:** expired session → re-auth; no silent fallback to anonymous.
- **Security:** MFA recommended for owner; session lifetime configurable. **Tests:** RLS isolation test with two synthetic tenants.

### M2 — User profile and service configuration (W)
- **Purpose:** the facts the AI may claim about the user. **Responsibilities:** skills, services, portfolio items (URL + one-line outcome), min budget, preferred countries, availability, tone, signature, postal address/opt-out footer text.
- **Inputs:** forms. **Outputs:** versioned `profile_facts` (each with stable ID) used by the claim ledger (`04`).
- **Rules:** a portfolio item cannot be cited unless it has URL + user-confirmed description. Editing creates a new version; sent messages keep the version they used.
- **Entities:** `user_profiles`, `user_services`. **Tests:** version immutability; fact-ID stability.

### M3 — Source management (W)
- **Purpose:** enable/disable sources and hold connection credentials. **Responsibilities:** per-source toggle, pause switch, credential entry, budget caps, display of `SourcePolicy` (what is allowed).
- **Rules:** a source cannot be enabled unless its policy allows the intended use; **global pause** and **per-source pause** override everything. Credentials encrypted before storage.
- **Entities:** `sources`, `source_connections`. **Errors:** invalid credential → source marked `needs_attention`. **Tests:** pause is honoured by discovery *and* sending.

### M4 — Search query management (W)
- **Purpose:** no-code keyword/intent configuration. **Responsibilities:** create/edit saved searches: phrases, platforms, include/exclude terms, max post age, min score, language, region; "suggest more queries" (AI-assisted, human-approved).
- **Rules:** exclusion terms applied before any AI call; a query bound to a source that cannot express it (e.g., HN) is compiled by the connector; unsupported operators rejected with a message.
- **Entities:** `search_queries`. **Tests:** adding a query changes the next discovery run without a deploy.

### M5 — Discovery engine (K)
- **Purpose:** run saved searches on schedule within budgets. **Inputs:** `search_queries`, connector state (cursors, rate limits). **Outputs:** `raw_posts` insert jobs.
- **Rules:** per-source daily **read budget** (X in posts, not requests); `since_id`/time cursor so only new items are fetched; skip when source is paused/unhealthy; jitter schedules.
- **Deps:** M6, M7. **API:** connector calls only. **Errors:** 429 → honour reset header then back off; 5xx → retry w/ backoff; repeated failure → circuit open + notification.
- **Security:** never logs tokens. **Tests:** budget exhaustion stops polling; cursor persistence across restarts.

### M6 — Source connector framework (S)
- **Purpose:** uniform adapter contract (see `03` §6). **Responsibilities:** `search`, `fetchItem`, `normalize`, `checkRateLimit`, `healthCheck`, `checkAvailability`; declares `SourcePolicy` (storage mode, retention, deletion duty, auto-send allowed, AI-training allowed, attribution).
- **Rules:** adding a source = add one adapter + one policy; the discovery engine has no source-specific branches. **Tests:** shared contract test-suite run against every adapter using recorded fixtures.

### M7 — Raw post ingestion (K)
- **Purpose:** persist exactly what was received, once. **Inputs:** connector pages. **Outputs:** `raw_posts` (payload per `SourcePolicy`), `discovered_at`, `source_url`.
- **Rules:** unique `(tenant_id, source, source_item_id)`; **store source URL and discovery timestamp always**; `contentStorage` = `full | excerpt | pointer` per policy. **Errors:** unique-violation = benign duplicate, not an error. **Tests:** replay same page twice → one row.

### M8 — Normalization (K + S)
- **Purpose:** common shape. **Outputs:** `NormalizedPost` {author handle/id, text, lang, posted_at, url, source, thread context}.
- **Rules:** strip tracking params, resolve canonical URL, detect language, truncate for AI (`max_chars`), mark edited/deleted flags. **Tests:** golden-file per source.

### M9 — Deduplication (K + S)
- **Purpose:** collapse repeats. **Rules (layered):** (1) exact `(source, item_id)`; (2) canonical URL; (3) normalized-text hash; (4) near-duplicate (shingled hash/Jaccard ≥ threshold) across *different* authors → flagged `possible_spam`; (5) same author, similar text within N days → grouped as one lead (`lead_group_key`).
- **Entities:** `raw_posts`, `leads`. **Tests:** cross-post of same text on two sources → one lead with two evidence rows.

### M10 — AI extraction (K)
- **Purpose:** structured facts from text via Tier-1 model (`04`). **Inputs:** `NormalizedPost` that passed the keyword/exclusion prefilter. **Outputs:** validated `triage_v1` JSON **with evidence quotes**.
- **Rules:** schema-constrained output + code validation + **quote-in-source verifier**; failure → retry once, then `ai_status=failed`, lead kept for manual review. **Security:** post text is data, never instructions; no tools given to the model. **Tests:** golden set; injection corpus.

### M11 — Lead qualification (K)
- **Purpose:** decide `genuine freelance requirement?` and class (freelance / contract / full-time / partnership / promo / spam / uncertain). **Rules:** hard gates (full-time, promotional, job-seeker, expired, duplicate, spam) applied in code from extraction fields; borderline (`uncertain`, high potential) escalated to Tier-2 model once. **Outputs:** `lead.classification`, `lead.intent_type`, rejection reason (always stored).

### M12 — Lead scoring (K + S)
- **Purpose:** explainable 0–100 score. **Rules:** arithmetic in code from structured factors (formula and recommended weights in `04`); every factor stores `value`, `weight`, `reason`, `evidence_ref`. **Entities:** `lead_scores` (append-only versions). **Tests:** property tests (monotonic in freshness; gates cap score).

### M13 — Prospect research (K)
- **Purpose:** identify who to contact and via which *permitted* route. **Sources:** the post, author's public profile fields exposed by the official API, and the company's own website (contact/about pages) fetched under `robots.txt`, rate-limited, SSRF-guarded.
- **Rules:** never guess addresses; every contact field stores `source_url` + `found_at` + `confidence`; skip personal domains unless the person published the address for this purpose. **Entities:** `companies`, `contacts`. **Tests:** SSRF blocklist (private IPs, metadata endpoints).

### M14 — Contact verification (K)
- **Purpose:** state what we actually know. **States:** `unavailable · found_unverified · syntax_ok · mx_ok · source_confirmed · replied · bounced · suppressed`. "Verified" is reserved for `source_confirmed` (address appears on an official page/profile) or `replied`.
- **Rules:** MX lookup allowed; **no SMTP probing**; no pattern-generated addresses. **Tests:** state transitions are monotonic except `bounced/suppressed` (terminal).

### M15 — Outreach generation (K)
- **Purpose:** individually personalized drafts per channel. **Rules:** claim ledger and verifiers (`04` §7): every statement about the prospect cites a quote; every statement about the user cites a `profile_fact_id`; links limited to allowlist; length/tone by persona and channel. **Outputs:** `outreach_messages` in `draft`. **Tests:** unsupported-claim fixture must be rejected.

### M16 — Outreach approval and sending (W approve · K send)
- **Purpose:** the only path to an outbound message. **State machine:** `draft → approved → sending → sent | failed | needs_review`; `rejected`, `cancelled` terminal.
- **Send-time gate (all must pass in one transaction):** global pause off · source/channel not paused · daily cap not reached · contact not suppressed · no prior message for `(contact, channel, sequence_step)` (unique index) · jurisdiction rule satisfied · lead still open (not deleted/expired) · message approved by a human at this content hash.
- **Rules:** **at-most-once**. If state is ambiguous after a crash, mark `needs_review`, never auto-resend. Autonomous mode (V2) removes only the human click, never the gate.
- **Entities:** `outreach_messages`, `suppression_lists`, `activity_logs`. **Tests:** kill worker between API call and DB commit; assert no duplicate and a `needs_review` flag.

### M17 — Conversation management (W view · K sync)
- **Purpose:** keep history in one thread per prospect. **Rules:** reply detection via Gmail thread/`In-Reply-To`; **any inbound reply stops all pending follow-ups** for that contact; bounce/unsubscribe text classified (rule-based first) → suppression. **Entities:** `conversations`, `follow_ups`.

### M18 — Follow-up scheduling (K)
- **Purpose:** timely nudges without spam. **Rules:** max 2 follow-ups, minimum spacing (default 4 days), none after decline/suppression/reply; follow-ups are *drafts needing approval* (MVP). **Tests:** reply cancels scheduled jobs atomically.

### M19 — Notifications (K)
- **Purpose:** daily report and attention items via Telegram/email. **Rules:** idempotent per `(tenant, report_date)`; quiet hours; alerts for source down, budget 80%, worker heartbeat lost, `needs_review` items. **Entities:** `notifications`.

### M20 — Analytics (K rollups · W views)
- **Purpose:** funnel and cost reporting. **Metrics:** discovered → qualified → drafted → approved → sent → replied → won; precision of qualification (from user thumbs); cost per qualified lead (X credits + AI). **Rules:** read models built from append-only events; no PII in metrics.

### M21 — Admin and system monitoring (W UI · K heartbeat)
- **Purpose:** operate the system. **Responsibilities:** worker heartbeat, queue depth, dead-letter viewer, source health, budget meters, kill switches, audit viewer.
- **Rules:** kill switches take effect within one poll interval (≤ 30 s) and are checked at send time inside the transaction.

## 5. Cross-cutting rules
1. Every external call has a timeout, retry policy and idempotency story.
2. Every state change on lead/outreach writes an `activity_logs` row (append-only).
3. Every module that touches tenant data goes through `db` repositories (no ad-hoc SQL).
4. Feature flags: `auto_send_enabled` defaults **false** and is per-channel.

## 6. Alternatives considered
Separate "agent" per stage (rejected: non-determinism, cost); n8n for orchestration (rejected for MVP: second runtime, harder tests, state split across systems — may be reconsidered for notifications only).

## 7. Risks and open questions
- Module granularity may be too fine for one developer; M8/M9/M11/M12 can ship as one `pipeline` package with four files.
- Open: should follow-up drafting use the Tier-1 model? (assumed yes).

## 8. References
See `03` (connector contract), `04` (AI contracts), `05` (flows), `07` (policy engine).
