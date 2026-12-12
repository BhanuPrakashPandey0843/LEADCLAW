# 09 — Architecture Assumptions and Risks

| | |
|---|---|
| Status | Draft for approval · Research date 2026-12-12 |

## 1. Purpose
List every assumption the architecture depends on, the technical and business risks found so far, the places where the product documents disagree, and the short investigations ("spikes") that must happen at the start of Phase 3.

## 2. Scope
Assumptions register, risk register, requirement conflicts, unverified items, Phase 3 spikes, decisions needing approval.

## 3. Assumptions register
| ID | Assumption | Impact if wrong |
|---|---|---|
| A-01 | One active user in MVP; ≤ 20 outbound emails/day; ≤ 200 X post reads/day | Costs and caps change |
| A-02 | LeadClaw is used to win paid work (commercial use) | If non-commercial, Vercel Hobby becomes allowed (ADR-005 less necessary) |
| A-03 | User sends from their own Google mailbox | A different sender (ESP/domain) changes `07` and `08` |
| A-04 | X commercial use is permitted under the Developer Agreement | Would remove X from MVP — **full agreement not read** |
| A-05 | HN content may be processed for lead discovery | Terms **not read**; low risk, verify |
| A-06 | Freelancer.com API terms allow this use | **Not read**; P1 depends on it |
| A-07 | Anthropic API data is not used for training by default and acceptable for this data | **Not verified**; check before sending contact data |
| A-08 | Claude price list from secondary trackers is accurate | Cost model ±; Anthropic page not fetched |
| A-09 | Gmail reconciliation of ambiguous sends is feasible via Message-ID or Sent search | If not, `needs_review` volume rises |
| A-10 | pg-boss works with the chosen Supabase connection mode | Might require direct connection or a different library |
| A-11 | Next.js + worker fit in 512 MB–1 GB | Hosting cost up |
| A-12 | Telegram Bot API remains free | Notification channel swap (email) |
| A-13 | India is the home jurisdiction; international recipients possible | Drives jurisdiction gate defaults |
| A-14 | Posts publicly asking for developers justify a relevant reply | Legal bases still require review per region |

## 4. Requirement conflicts and gaps found in the briefs
| # | Finding | Proposed handling |
|---|---|---|
| C-01 | **Lead-score weights differ** between the product brief (intent 25, skill 25, commercial 20, freshness 15, contact 10, clarity 5) and the Phase 2 prompt (skill 25, clarity 25, intent 20, freshness 15, contact 10, scope 5) | Recommend a third set (30/25/15/15/10/5) — **approval needed**, not silently applied |
| C-02 | Brief ranks LinkedIn and Reddit as "highest priority" sources; research shows no permitted automated access | Manual Capture; deprioritize; explicit user acknowledgement requested |
| C-03 | "Maximum permitted automation" and "autonomous mode" vs X rules, LinkedIn rules, email law | Autonomy limited to V2 email with gates; never X/LinkedIn |
| C-04 | "Near-zero infrastructure cost" vs X pay-per-read pricing and production needs (Pro DB, backups) | Provide scenario costs; user decides budget |
| C-05 | Candidate stack "Vercel + separate worker host" | Proposed one PaaS (ADR-005) — approval needed |
| C-06 | CRM statuses lack explicit terminal states for decline/stale/source-deleted | Added three states — approval needed |
| C-07 | Brief says "Reddit contextual reply draft where appropriate" | Allowed only as Manual Capture drafts the user posts |
| C-08 | Product brief section 15 was cut off in the first paste (completed in the follow-up message) | Used the completed list of 14 criteria |
| C-09 | "Verified" email must never be guessed | Defined states; "verified" only when source-confirmed or replied |

## 5. Risk register
| ID | Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|---|
| R-01 | Platform terms change again (Reddit changed repeatedly in 2025–26; X repriced Feb and Apr 2026) | High | High | `SourcePolicy` registry, kill switches, contract tests, monthly terms review | Dev |
| R-02 | X read costs exceed budget | Medium | Medium | Daily post budget, console spending limit, precise queries, `since_id` | Dev |
| R-03 | **Unknown X billing of expansions/user objects** | Medium | Medium | Phase 3 spike measuring credit debit per call | Dev |
| R-04 | Duplicate email sent after crash | Low | High | At-most-once protocol; `needs_review`; kill-and-restart tests | Dev |
| R-05 | Spam/legal complaint from outreach | Medium | High | Human approval, jurisdiction gate, caps, honest content, opt-out, lawyer review before V2 | Owner |
| R-06 | Prompt-injected or hallucinated draft reaches a prospect | Medium | High | Claim ledger + verifiers + approval | Dev |
| R-07 | Worker unreliability on free schedulers | Medium | Medium | Always-on worker, idempotent jobs, watchdog | Dev |
| R-08 | Supabase Free pauses or loses data | Medium | High | Prod on Pro; weekly dumps otherwise | Owner |
| R-09 | Gmail OAuth friction (7-day tokens in Testing; unverified-app screen; SaaS verification) | High | Medium | "In production/unverified" for personal use; plan verification only if SaaS | Dev |
| R-10 | RLS bypass in worker causes cross-tenant leak (future multi-user) | Low | Very high | Repository tenant args + CI tests | Dev |
| R-11 | Over-engineering for one user | Medium | Medium | Merge M8/M9/M11/M12 into one `pipeline` package; defer analytics sophistication | Dev |
| R-12 | AI classification precision too low → noisy dashboard | Medium | Medium | Golden set ≥150, thresholds, feedback loop | Dev |
| R-13 | Manual Capture friction reduces LinkedIn/Reddit coverage | High | Medium | Mobile share-target, one-tap capture, clipboard detection | Dev |
| R-14 | Cost/price data wrong (secondary sources) | Medium | Low–Medium | Re-verify on official pages in Phase 3 spike | Dev |
| R-15 | Developer time: scope too large for solo build | High | Medium | Strict MVP slice (see `PHASE-2-EXECUTIVE-SUMMARY`) | Owner |

## 6. Unverified items (do not rely on until checked)
1. X Developer Agreement commercial clauses; X rate limits and 7-day window (secondary only).
2. Freelancer.com API terms, rate limits, access without OAuth.
3. HN commercial-reuse and attribution terms.
4. Brave Search terms on storing results.
5. Anthropic official pricing page, rate limits by tier, latency, data-handling terms.
6. Google Workspace pricing; Gmail restricted-scope verification cost/time for SaaS.
7. Error-tracker and log-sink free tiers; Telegram bot terms.
8. pg-boss behaviour with Supabase pooled connections.
9. Reddit official announcement text (news coverage used).

## 7. Phase 3 spikes (each ≤ ½ day, before building features)
| Spike | Question | Output |
|---|---|---|
| S-1 | How does X bill search with `expansions=author_id`? | Cost-per-100-posts table |
| S-2 | Gmail: can we set Message-ID / find sent mail reliably for reconciliation? | Chosen reconciliation method |
| S-3 | pg-boss on Supabase: connection mode, advisory locks, cron | Connection recipe |
| S-4 | Anthropic: structured-output JSON-Schema subset, latency of Haiku/Sonnet, rate limits, data terms | Go/no-go + schema constraints |
| S-5 | Freelancer.com & HN terms read end-to-end | P1 decision |
| S-6 | Golden-set labelling of 150 posts (HN + captured) | Baseline precision/recall |
| S-7 | Next.js + worker memory footprint | Hosting size |

## 8. Decisions requiring approval (also in the executive summary)
1. Scoring weights (C-01).
2. X monthly budget and human-sent X messages.
3. Single-PaaS hosting vs Vercel (C-05).
4. Supabase Pro for production.
5. Manual-Capture-only for LinkedIn/Reddit (C-02).
6. Human-approved sending until V2; legal review before autonomy.
7. Added CRM terminal states and entities (`profile_facts`, `worker_heartbeats`).
8. First-90-day target countries (jurisdiction defaults).

## 9. Open questions
Who owns the monthly terms/pricing review? Should the daily report include cost? Is a custom domain budgeted?

## 10. References
`03` (source evidence), `04` (AI assumptions), `07` (legal baseline), `08` (cost assumptions).
