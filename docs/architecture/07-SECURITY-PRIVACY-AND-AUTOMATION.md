# 07 — Security, Privacy and Automation Policy

| | |
|---|---|
| Status | Draft for approval · Research date 2026-12-12 |
| Evidence labels | **[V]** official page · **[S]** secondary · **[A]** assumption |
| Legal note | Not legal advice. Have a qualified lawyer review the sending rules before enabling anything beyond human-approved email. |

## 1. Purpose
Define how LeadClaw protects data and accounts, and the hard limits on automation so the system can never behave like a spam engine or break platform rules.

## 2. Scope
Authentication/authorization, tenant isolation (RLS), secrets, encryption, validation, rate limits, audit, retention/deletion, public contact data, email permissions, opt-out, duplicate-outreach prevention, human approval, platform compliance, automation levels, legal baseline, threat model.

## 3. Security principles
Secure by default · least privilege · deny on doubt (a send is blocked when any check is uncertain) · everything auditable · human in the loop for anything that leaves the system.

## 4. Authentication and authorization
- Supabase Auth; email magic link or OAuth; **MFA recommended** for the owner. Session lifetime configurable.
- Roles: `owner` now; `member` reserved. Authorization checked **server-side** on every mutation; the UI never decides.
- Service role key exists **only in the worker's environment**, never in browser bundles or the web process's client code.

## 5. Multi-tenant isolation and RLS
- Every tenant table has `tenant_id`; RLS policy: row visible/mutable only when `tenant_id` equals the caller's tenant claim.
- **Web** connects as the user → RLS enforced. **Worker** uses a privileged connection → RLS bypassed → all access goes through the `db` package, which requires a tenant context argument; raw SQL elsewhere is a lint failure.
- Tests (CI, blocking): two synthetic tenants; every repository method is exercised to prove tenant A cannot read or write tenant B; RLS policies tested directly with each role.
- The queue schema (`pgboss`) and any `internal` schema are **not exposed** through the Supabase REST layer.
- `activity_logs`: INSERT-only for application roles (UPDATE/DELETE revoked).

## 6. Secrets and key management
| Secret | Where it lives | Rules |
|---|---|---|
| Supabase service role key, DB URL | Host secret store + GitHub encrypted secrets | Never in repo; rotate on suspicion |
| Claude API key | Host secret store | Spending limit set at provider **[A — verify console option]**; separate key per environment |
| X credentials | Host secret store | **Console spending limit** [V] + app-side daily read budget |
| Gmail OAuth refresh tokens | DB, **application-level encrypted** (AES-256-GCM, key from host secret store) | Never logged; revoke endpoint wired to "disconnect" |
| Telegram bot token | Host secret store | Chat-id allowlist |
- `.env.example` documents names only. Secret scanning enabled on the repo [A — GitHub feature availability for private repos not verified].
- Logs and error reports are scrubbed (tokens, email bodies, post text truncated).

## 7. Encryption
TLS everywhere; provider-managed encryption at rest for the database [A — confirm in provider docs]; application-level encryption for OAuth tokens; backups encrypted before leaving the database host (age/GPG).

## 8. Input validation and abuse protection
- Zod schemas on every API boundary; reject unknown fields.
- **SSRF guard** for any server-side fetch (company sites, Manual Capture URL preview): allow only `http/https`, resolve DNS and block private/link-local/metadata ranges, cap redirects, cap size and time, respect `robots.txt`.
- **Header injection:** subject/recipient fields sanitized; recipients come only from stored contacts, never from model output.
- **Rate limiting:** per-user limits on mutations, per-connector rate limiters and budgets, per-channel send caps.
- **XSS:** post text rendered as text, never HTML; Markdown/HTML from sources sanitized.

## 9. AI-specific threats
| Threat | Control |
|---|---|
| Prompt injection inside posts/websites | No tools for the model; data-wrapped inputs; schema-bound outputs; URL allowlist; claim verification in code; human approval |
| Hallucinated claims in drafts | Claim ledger: quotes and `profile_fact_id`s verified by code (`04`) |
| Data exfiltration through drafts | Drafts cannot contain URLs/emails outside allowlist or the contact's own |
| Excess cost | Daily AI budget cap, tier gating, per-lead call caps |
| Sensitive data to provider | Send minimum fields; no tokens or unrelated personal data; provider terms to be verified **[A]** |

## 10. Audit, retention and deletion
- **Audit:** every state change and every send decision (including *blocked* sends with reason) writes `activity_logs` (actor, action, entity, hashes, time).
- **Retention defaults (configurable per tenant and per source):** non-qualified `raw_posts` 30 days; qualified leads' source text 180 days; contacts of declined/lost leads 12 months then anonymized; `activity_logs` 24 months; **suppression entries kept indefinitely as hashes**.
- **Source overrides:** `SourcePolicy.retentionDays` and `mustHonorDeletes` win over defaults (X requires honouring deletes/edits [V]; Reddit-style 48-hour deletion duty would apply if ever enabled [S]; WWR forbids storing [V]).
- **Deletion requests:** "forget this person" removes contact + message bodies + derived personal fields, keeps a hashed suppression record. A tenant export/delete function is required before multi-user launch.

## 11. Public contact information handling
- Only addresses and routes **published by the person/company for contact**, or present in their own public post, are stored.
- Store provenance with each field: `contact_source_url`, `found_at`, `confidence`. **Never guess or pattern-generate** addresses; never label unverified as verified.
- Personal-looking addresses (free mail domains) are used only if the person published them for this purpose (e.g., HN freelancer-thread convention).
- Include a short "how I found you" line in first emails (transparency; supports GDPR/DPDP-style notice) **[A — wording to be reviewed]**.

## 12. Email permissions (Gmail API)
| Topic | Finding / rule |
|---|---|
| Scopes | `gmail.send` (sending) and `gmail.readonly` (reply sync, Inbox source). Read scopes on Gmail are "restricted" **[S]** |
| Personal use | Use an **External** OAuth app; leave status **Testing** only for development because **refresh tokens expire after 7 days in Testing** [S]; for the owner's own mailbox, set **In production** and accept the "unverified app" screen; Google caps unverified apps at **100 users** [V: support.google.com/cloud/answer/13463817] |
| Multi-user SaaS | Requires **sensitive/restricted-scope verification** (and likely a security assessment) — cost and lead time **not researched**; flagged as a business decision before any SaaS launch |
| Limits | Free Gmail ≈ **500 messages/day** [S]; Workspace **2,000 messages/day**, 3,000 external recipients/day [V]. LeadClaw default cap **≤ 20/day**, warm-up ramp |
| Deliverability | Google's bulk-sender rules (SPF/DKIM/DMARC) apply above 5,000/day [S] — irrelevant at our volume, but a **custom domain with SPF/DKIM/DMARC is recommended** before any sustained outreach |
| Content | Real sender identity, honest subject lines, physical postal address and opt-out line (CAN-SPAM) [S], plain-text first |

## 13. Opt-out and suppression
- Every outreach email carries an opt-out line and a **signed, expiring, single-purpose link** (`/u/{token}`) that adds the address to `suppression_lists` immediately (public route; returns no data).
- Inbound replies are scanned by rules for "unsubscribe / stop / remove me / not interested" → suppression; ambiguous cases route to the user.
- Suppression is checked **at send time inside the gate transaction**, not only at draft time. Entries are permanent unless the *person* later re-engages.
- Bounces suppress the address; repeated hard bounces raise a sender-health alert.
- Domain-level suppression is an explicit user option.

## 14. Duplicate-outreach prevention
Unique partial index on `(tenant, contact, channel, step)` · cross-lead "ever contacted" lookup by `contact_key` · idempotency key per send · at-most-once protocol with `needs_review` on ambiguity (`05` §4.4, §6).

## 15. Human approval
Every message passes through an approval step bound to a **content hash**; any edit after approval invalidates it. Approval records user, time and the evidence displayed. `auto_send_enabled` defaults **false** per channel; turning it on requires re-authentication and writes an audit entry.

## 16. Required controls (must exist before first send)
| Control | Behaviour |
|---|---|
| **Global pause** | One switch stops discovery, drafting jobs and sending; checked inside the send transaction; effective ≤ 30 s |
| **Per-source pause** | Stops discovery and any message sourced from that platform |
| **Per-channel sending limits** | Daily and per-hour caps; ramp-up schedule for new mailboxes |
| **Suppression list** | Email/domain/handle, hashed, permanent |
| **Opt-out tracking** | Source of each opt-out stored; reportable |
| **Audit history** | Immutable log with filters; export |

## 17. Automation levels
| # | Level | MVP | V1 | V2 | Notes |
|---|---|---|---|---|---|
| 1 | Automatic discovery | ✅ | ✅ | ✅ | Official/permitted sources only; budgets enforced |
| 2 | Automatic extraction | ✅ | ✅ | ✅ | Schema + evidence verified |
| 3 | Automatic qualification | ✅ | ✅ | ✅ | Gates in code |
| 4 | Automatic scoring | ✅ | ✅ | ✅ | Deterministic, explained |
| 5 | Automatic prospect research (permitted sources) | ✅ (light) | ✅ | ✅ | Public pages only; `robots.txt`; no guessing |
| 6 | Automatic outreach drafting | ✅ | ✅ | ✅ | Claim-verified; needs AI available |
| 7 | **Human-approved outreach (default)** | ✅ | ✅ | ✅ | Every message |
| 8 | Automated sending via explicitly authorized, compliant channels | ❌ | ❌ | **Email only**, opt-in, region-gated, capped, after legal review | **Never** X or LinkedIn; Reddit not applicable |
| 9 | Automatic reply tracking where supported | ❌ | ✅ (Gmail) | ✅ | X replies are handled in the X app |

## 18. Platform compliance matrix
| Platform | Allowed in LeadClaw | Forbidden by design |
|---|---|---|
| X | Read via official API within budget; human-sent replies/DMs | Automated unsolicited DMs, keyword-triggered replies, bulk follow/like, scripting the website [V] |
| LinkedIn | Manual Capture of text the user pastes; AI-drafted notes the user sends | Scraping, bots, auto connection requests/messages, session-cookie use, extensions that read the site [V] |
| Reddit | Manual Capture only | API use without approval/contract, RSS, scraping, AI training on Reddit data [S] |
| Hacker News | Official APIs; manual replies | Bulk unsolicited messaging |
| Freelancer.com / Upwork | Official API after approval/terms review; human submits bids | Scraping, job-watcher bots, mass proposals, taking clients off-platform where rules forbid it [V for Upwork] |
| Websites | Polite, `robots.txt`-obeying fetch of contact pages for qualified leads | CAPTCHA bypass, bulk crawling, login-walled content |

## 19. Legal baseline for email (summary — verify with counsel)
| Region | Baseline | LeadClaw rule |
|---|---|---|
| **US (CAN-SPAM)** | Opt-out regime: truthful headers/subject, sender identity, postal address, working opt-out honoured promptly [S] | Allowed with footer; opt-out within the same day in practice |
| **UK (PECR + UK GDPR)** | Corporate subscribers can be emailed without prior consent; **sole traders/some partnerships are individual subscribers and need consent**; UK GDPR still applies to named people [S] | Auto-block when recipient looks like an individual/sole trader unless user confirms corporate status |
| **EU (GDPR + national ePrivacy)** | Legitimate interest for B2B possible with documented assessment; national rules vary (e.g., stricter in Germany) [S] | **Blocked by default**; user must confirm country rule and record a legitimate-interest note |
| **Canada (CASL)** | Opt-in model; implied consent can arise from conspicuous publication of a work address *with no refusal and relevant to the role*; keep proof [S] | Blocked by default; allowed only with recorded basis + proof URL |
| **India (DPDP Act 2023 + Rules 2025)** | Core obligations commence **~13 May 2027**; Act does not apply to personal data the person made publicly available [S: law-firm summaries] | Design for notice, purpose limitation, deletion, retention now |
| **Unknown country** | — | Email blocked until jurisdiction set |
Mechanism: `contacts.jurisdiction` + `entity_kind` (company / individual / unknown) feed a **jurisdiction gate** in the send transaction.

## 20. Threat model (top items)
| Threat | Likelihood | Impact | Mitigation |
|---|---|---|---|
| OAuth token theft | Low | Very high | Encryption, least scope, revoke, anomaly alerts |
| Prompt-injected draft sent | Medium | High | Human approval + verifiers |
| Cross-tenant read via worker bug | Low | Very high | Repository tenant arg + CI isolation tests |
| Duplicate/unsolicited sends | Medium | High | Gate, idempotency, caps, pause |
| Source ToS violation | Medium | High | Source policy registry; no scraping |
| Cost runaway (X/AI) | Medium | Medium | Budgets + provider spending limits |
| Data breach of contact list | Low | High | RLS, encryption, minimal retention |

## 21. Alternatives
Dedicated ESP for outreach (rejected for MVP: reputation/policy overhead and pricing not researched); storing OAuth tokens in a secrets manager only (viable; chosen design keeps them in DB encrypted for simplicity — revisit with a vault); stricter "no personal email ever" rule (safer but would discard HN freelancer-thread leads).

## 22. Risks
Legal interpretation errors (High) · Gmail OAuth verification path for SaaS (Medium) · RLS bypass in worker (Medium) · Over-collection of personal data (Medium).

## 23. Open questions
1. Which countries are in scope for the first 90 days? (drives the jurisdiction gate defaults)
2. Is a custom sending domain in scope for MVP?
3. Who reviews the legal baseline (lawyer/advisor) before V2 autonomous email?

## 24. References
X automation rules https://help.x.com/en/rules-and-policies/x-automation · X guidelines https://docs.x.com/developer-guidelines.md · LinkedIn prohibited tools https://www.linkedin.com/help/linkedin/answer/a1341387 · Upwork automation https://support.upwork.com/hc/en-us/articles/43342677368467-Use-bots-and-other-automation-properly · Google unverified apps https://support.google.com/cloud/answer/13463817 · Gmail limits https://knowledge.workspace.google.com/admin/gmail/gmail-sending-limits-in-google-workspace · DPDP overviews https://www.dlapiperdataprotection.com/?c=IN&t=law , https://www.hoganlovells.com/en/publications/indias-digital-personal-data-protection-act-2023-brought-into-force- · Cold-email law summaries (secondary) https://www.lemlist.com/blog/cold-email-laws-by-country , https://sendpotion.com/feeds/blog/casl-canada-cold-email-requirements
