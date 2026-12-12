# 05 — Data Flow and Failure Handling

| | |
|---|---|
| Status | Draft for approval · Research date 2026-12-12 |

## 1. Purpose
Document the full lifecycle of a lead, every pipeline, and how each failure class is handled so that **no message is sent twice**, **no lead loses its source URL or discovery timestamp**, and recoveries are boring.

## 2. Scope
Six pipelines, the lead/outreach state machines, failure matrix, idempotency rules.

## 3. Lead lifecycle
```mermaid
stateDiagram-v2
  [*] --> Discovered
  Discovered --> Rejected: gate or score below threshold
  Discovered --> Qualified: score at or above min score
  Qualified --> ContactResearched: research done
  ContactResearched --> Drafted: draft passes verifiers
  Drafted --> Approved: human approves content hash
  Approved --> Sent: send gate passes and provider accepts
  Sent --> AwaitingResponse
  AwaitingResponse --> Interested: reply positive
  AwaitingResponse --> Declined: reply negative or opt-out
  AwaitingResponse --> Stale: no reply after final follow-up
  Interested --> ProposalSent
  ProposalSent --> Won
  ProposalSent --> Lost
  Qualified --> SourceGone: post deleted or expired
  ContactResearched --> SourceGone
  Drafted --> SourceGone
  Declined --> [*]
  Won --> [*]
  Lost --> [*]
  Rejected --> [*]
  Stale --> [*]
  SourceGone --> [*]
```
Mapping to the brief's CRM statuses: New lead discovered = `Discovered`; AI qualified = `Qualified`; Contact researched = `ContactResearched`; Message drafted = `Drafted`; Message sent = `Sent`; Awaiting response = `AwaitingResponse`; Interested/Meeting = `Interested`; Proposal sent; Won/Lost/Rejected. `Declined`, `Stale`, `SourceGone` are added to make terminal states explicit **(proposed addition — approval requested)**.

## 4. Pipelines

### 4.1 Discovery pipeline
```mermaid
flowchart TD
  T["Scheduler tick (pg-boss cron)"] --> P{"Global pause or source pause?"}
  P -- "yes" --> X1["Skip + log"]
  P -- "no" --> H{"Source health ok and budget left?"}
  H -- "no" --> X2["Skip + notify if degraded"]
  H -- "yes" --> S["connector.search(query, cursor)"]
  S --> E{"Error?"}
  E -- "RateLimited" --> W["Re-enqueue at resetAt"]
  E -- "Transient" --> R["Retry with backoff"]
  E -- "Permanent or SchemaDrift" --> A["Mark degraded + alert"]
  E -- "none" --> I["Insert raw_posts ON CONFLICT DO NOTHING"]
  I --> C["Advance cursor in same transaction"]
  C --> N["Enqueue normalize job per new row (job key = raw_post id)"]
  C --> M["Add billable units to usage ledger"]
```

### 4.2 AI qualification pipeline
```mermaid
flowchart TD
  N["Normalized post"] --> F0{"Tier 0 rules: age, exclusions, spam patterns"}
  F0 -- "reject" --> RJ["Rejected with reason code"]
  F0 -- "pass" --> D1{"Duplicate or same-author group?"}
  D1 -- "yes" --> MG["Attach as evidence to existing lead"]
  D1 -- "no" --> AI1["Tier 1 call: triage_v1"]
  AI1 --> V1{"Schema + evidence verifier"}
  V1 -- "fail twice" --> MR["ai_status=failed -> manual review"]
  V1 -- "ok" --> G{"Code gates"}
  G -- "gate hit" --> RJ
  G -- "pass" --> SC["Deterministic score + stored explanation"]
  SC --> B{"Borderline or high potential?"}
  B -- "yes" --> AI2["Tier 2 qualify_v1"] --> SC2["Re-score if gates changed"]
  B -- "no" --> OUT
  SC2 --> OUT{"Score >= search min_score?"}
  OUT -- "yes" --> Q["Lead Qualified + notify if High"]
  OUT -- "no" --> AR["Archive (kept for audit and calibration)"]
```

### 4.3 Prospect research pipeline
```mermaid
flowchart TD
  Q["Qualified lead"] --> A["Read contacts in post and author's public profile fields via official API"]
  A --> B{"Company website known?"}
  B -- "yes" --> C["Polite fetch of contact and about pages: robots.txt, SSRF guard, 1 req/s per host"]
  B -- "no" --> D["Optional Brave query for company site (pointer-only)"]
  D --> C
  C --> E["Extract published emails, forms, profile links with source_url"]
  E --> F{"Already a contact or suppressed?"}
  F -- "suppressed" --> S["Stop: lead blocked, reason recorded"]
  F -- "known" --> K["Link to existing contact (duplicate prospect)"]
  F -- "new" --> N["Create contact with provenance and confidence"]
  K --> V["Verification: syntax, MX, source_confirmed"]
  N --> V
  V --> R{"Any permitted route?"}
  R -- "none" --> U["contact_status=unavailable: Manual route or archive"]
  R -- "yes" --> Z["Choose best permitted channel and enqueue drafting"]
```

### 4.4 Outreach approval and sending pipeline
```mermaid
sequenceDiagram
  participant W as Web (approval UI)
  participant DB as Postgres
  participant K as Worker (sender)
  participant G as Gmail API
  W->>DB: approve(message_id, content_hash)
  K->>DB: Txn A begin, advisory lock per tenant
  K->>DB: Gate checks: global pause, source/channel pause, daily cap, suppression, unique (contact, channel, step), jurisdiction, lead still open, hash still matches
  alt gate fails
    K->>DB: status=blocked + reason, commit
  else gate passes
    K->>DB: status approved to sending, attempt_id, idempotency_key, commit Txn A
    K->>G: messages.send (NOT auto-retried after this point)
    alt provider accepted
      K->>DB: Txn B: provider_message_id, sent_at, status=sent, counters, activity_log
    else definite rejection (4xx)
      K->>DB: status=failed + reason
    else ambiguous (timeout/crash)
      K->>DB: status=needs_review (sweeper reconciles; never blind resend)
    end
  end
```
**Rule:** retries are permitted only *before* the network call. After the call begins, the only automatic action is reconciliation (search the user's Sent mail for our Message-ID / recipient + time window — mechanism validated in a Phase 3 spike) or `needs_review`.

### 4.5 Follow-up and reply pipeline
```mermaid
flowchart TD
  T["Reply-sync tick (every 15 min) or follow-up due"] --> S["Gmail sync: new messages in tracked threads"]
  S --> RP{"Inbound message from prospect?"}
  RP -- "yes" --> ST["Cancel all pending follow-ups for contact (same transaction)"]
  ST --> CL["Classify: rules first (unsubscribe, out-of-office, bounce), AI second (interested, declined)"]
  CL -- "unsubscribe or stop" --> SUP["Add to suppression list: permanent"]
  CL -- "bounce" --> BN["Mark address bounced: suppress"]
  CL -- "interested" --> IN["Status Interested + notify now"]
  CL -- "declined" --> DC["Status Declined: no further contact"]
  RP -- "no, follow-up due" --> CH{"Within max follow-ups, spacing ok, not suppressed, not paused?"}
  CH -- "no" --> SK["Mark Stale or skip"]
  CH -- "yes" --> DR["Draft follow-up (verified) then approval queue"]
```

### 4.6 Error recovery workflow
```mermaid
flowchart TD
  J["Job fails"] --> K{"Classify error"}
  K -- "Transient" --> B["Backoff + jitter, max attempts"]
  K -- "RateLimited" --> W["Delay until reset"]
  K -- "AuthExpired" --> AU["Pause source + notify: reconnect"]
  K -- "Permanent or validation" --> DL["Dead-letter queue + notify"]
  B -- "exhausted" --> DL
  DL --> HV["Dashboard DLQ viewer: retry, edit, or discard"]
  X["Worker crash or restart"] --> RC["On boot: release expired job locks; sweep 'sending' older than T to needs_review; recompute caps from DB; resume cron"]
  DBF["DB unavailable"] --> HB["Worker pauses polling with backoff; web shows degraded banner; no in-memory queues"]
```

## 5. Failure matrix
| Scenario | Detection | Handling | Residual risk |
|---|---|---|---|
| **Duplicate posts** | Unique `(source,item_id)`, URL, text hash, near-dup | Drop/attach as evidence; one lead | Paraphrased spam slips through → human thumbs |
| **Duplicate prospects** | Contact key = normalized email → else X user id → else profile URL; company domain | Merge to one `contact`; leads link to it | Different emails for same person → manual merge UI |
| **Deleted source posts** | Pre-send `checkAvailability`; X batch compliance/re-lookup; HN `deleted/dead` | `SourceGone`, cancel drafts, purge content per policy | Deletion between check and send (seconds) — accepted |
| **Expired opportunities** | Age > search max-age; AI `timeline`; user flag | Archive; freshness factor 0 | Post still "open" in author's mind |
| **Missing contact info** | Research ends with no route | `unavailable`; route: Manual Capture reply or archive | Lost lead |
| **Invalid contact details** | Syntax/MX fail; bounce | Suppress address; never retry | Typos in source |
| **AI failures** | Timeout/429/5xx/invalid JSON | Retry → breaker → `deferred`; no fake drafting | Lead aging while AI is down |
| **AI hallucinations** | Quote/claim/URL verifiers | Regenerate once → flag; human sees evidence beside draft | Plausible but misleading *interpretation* |
| **API rate limits** | 429 + reset header; self-budget | Wait; spread polling | Missed window on 7-day search [S] if down long |
| **Source outages / terms change** | Health checks; `SchemaDrift`; policy switch | Degrade source; notify; kill switch per source | Silent semantic changes → contract tests |
| **Database failures** | Connection errors | Pause polling; no volatile queue; resume from DB; Pro plan has daily backups (Free has none) [S] | Data loss on Free tier → weekly encrypted dump |
| **Worker crashes** | Heartbeat gap; expired job locks | Locks expire → jobs retried; sends handled by 4.4 rules | Ambiguous send → `needs_review` |
| **Email bounces** | Gmail bounce messages (mailer-daemon) classified by rules | Address `bounced` → suppression; sender-reputation counter | Soft bounces misclassified |
| **Prospect declines** | Reply classification (rules+AI), manual status | Contact `declined`: permanent suppression for that campaign; no follow-ups | Misread sentiment → user override |
| **Unsubscribes / opt-outs** | Opt-out link token, reply keywords ("unsubscribe", "stop", "remove me"), manual | Global suppression by email **and domain option**; checked at send time | Opt-out sent from different address → manual add |
| **Repeated outreach** | Unique index `(contact, channel, sequence_step)`; "ever contacted" check across leads/tenants of the same user | Block + reason; cross-lead memory by contact key | New alias of same person |

## 6. Idempotency rules (normative)
1. **Ingestion:** `INSERT … ON CONFLICT (tenant_id, source, source_item_id) DO NOTHING`.
2. **Jobs:** every job has a deterministic key (e.g., `normalize:{raw_post_id}`, `score:{lead_id}:{scoring_version}`); duplicates collapse.
3. **AI results:** stored by `(raw_post_id, prompt_version, schema_version, model)`; re-run reads the stored result.
4. **Outreach:** unique partial index on `(tenant_id, contact_id, channel, sequence_step)` for statuses `sending|sent|needs_review`; `idempotency_key = hash(tenant, contact, channel, step, content_hash)`.
5. **Sending is at-most-once** (see 4.4). A missed send is acceptable; a duplicate is not.
6. **Reply sync:** unique `(tenant_id, provider_message_id)`.
7. **Notifications/reports:** unique `(tenant_id, kind, period)`.
8. **Follow-ups:** unique `(conversation_id, step)`; replies cancel in the same transaction that stores the reply.
9. **Caps:** daily send cap enforced inside the gate transaction under a per-tenant advisory lock so concurrent workers cannot exceed it.
10. **Provenance:** `source_url` and `discovered_at` are `NOT NULL` and immutable on `raw_posts` and `leads`.

## 7. Alternatives
Exactly-once sending via Gmail "draft then send" two-phase: **rejected** — Gmail drafts add API calls and still do not provide provider-side idempotency keys **[A — verify in spike]**. Event sourcing for the whole system: rejected (overkill); only `activity_logs` and `lead_scores` are append-only.

## 8. Risks
Reconciliation of ambiguous sends depends on Gmail behaviour (Message-ID handling) — **spike required**; free-scheduler jitter (GitHub cron may skip runs [S]) — design is tolerant; clock skew affects freshness (use DB time).

## 9. Open questions
1. Approve added terminal states (`Declined`, `Stale`, `SourceGone`)?
2. Should an opt-out suppress the whole **domain** by default? (recommended: ask per case)

## 10. References
pg-boss https://github.com/timgit/pg-boss · X compliance https://docs.x.com/x-api/x-api-v2/compliance/batch-compliance · Gmail limits https://knowledge.workspace.google.com/admin/gmail/gmail-sending-limits-in-google-workspace
