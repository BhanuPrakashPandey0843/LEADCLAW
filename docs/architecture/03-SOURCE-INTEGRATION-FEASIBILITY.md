# 03 — Source Integration Feasibility

| | |
|---|---|
| Status | Draft for approval |
| Research date | **2026-12-12** |
| Evidence labels | **[V]** read on an official page this session · **[S]** secondary source (news, vendor blog, law-firm note) · **[A]** assumption / not checked |
| Legal note | Nothing here is legal advice. Terms were summarised from what was retrieved; re-read the primary text before enabling any source. |

## 1. Purpose
Decide which sources LeadClaw can legitimately and economically use, what each costs, and what automation each permits. Design the connector contract that keeps the rest of the system source-agnostic.

## 2. Scope
X, LinkedIn, Reddit, Hacker News, freelance marketplaces (Freelancer.com, Upwork), RSS/job boards, public web search, public websites, Indie Hackers, plus two sources the brief did not list but that are the safest: **Manual Capture** and **Inbox (user's own alert emails)**.

## 3. Headline findings (what changed the architecture)
1. **Reddit is effectively closed to new builders.** Self-service credentials ended 11 Nov 2025; new public-API requests stopped 31 Oct 2026; RSS ended 13 Nov 2026; remaining public API access ends **March 2027**; commercial use needs written approval + contract [S: TechCrunch, Unite.AI, TechRepublic, Decrypt; V: policy name]. → **Exclude from MVP.**
2. **X allows discovery but forbids the automation the brief wants.** Reading posts is a paid, metered API ($0.005/post) [V]; but automated replies based on keyword searches, bulk/unsolicited DMs and scripted (non-API) automation are prohibited [V: Automation Rules, updated April 2026]. → **X = discovery + human-sent outreach only.** Autonomous X messaging is *not designable*.
3. **LinkedIn prohibits bots and copying data via third-party tools** (User Agreement §8.2) [V], and general developers have no post-search API [V: "most permissions require approval"]. → **No automated LinkedIn anything.** Provide *Manual Capture*.
4. **Hacker News is the cleanest free source**: official Firebase API (no key, no stated rate limit) and Algolia search API (10,000 req/hour/IP) [V/S]. Monthly "Freelancer? Seeking freelancer?" threads contain genuine buyers. → **MVP proof-of-concept source** (satisfies acceptance criterion "one working authorized source" at $0).
5. **Search-API landscape moved**: Bing Search API retired 11 Aug 2025; Google Custom Search JSON API closed to new customers and ends 1 Jan 2027 [S]; Brave Search API is $5 / 1,000 requests with $5 monthly credit [V] **but its terms reportedly restrict storing/caching results** [S] → use as a *pointer-only* discovery aid, V1.
6. **Marketplaces are on-platform channels**, not cold-email lists. Upwork bans scraping and "job watcher" bots and gates API use by approval; commercial API use reportedly limited to selected partners [V/S]. Freelancer.com has an official REST API [S].

## 4. Source integration matrix
| Source | Access method | Commercial usage | Authentication | Pricing (2026-12-12) | Rate limits | Data available | Automation restrictions | Complexity | MVP priority | Recommendation |
|---|---|---|---|---|---|---|---|---|---|---|
| **X** | Official API v2, pay-per-use [V] | Permitted under developer terms **[A — full Developer Agreement not read]** | OAuth/Bearer via Developer Console [V] | **$0.005 per post read; $0.010 per user read; $0.015 per post/DM create ($0.20 with URL); 3M reads/cycle cap** [V]. New payers can earn up to $70 credits [V]. Search window 7 days [S] | Recent search ≈ 450/15 min per app, 300 per user [S] | Post text, id, time, author id, public metrics; users via lookup/expansions | **No automated unsolicited DMs/replies; no keyword-triggered auto-replies; no scripting the website** [V] | Low–Medium | **P0** (discovery only) | **Integrate — read-only + budget guard; outreach = human** |
| **Hacker News** | Firebase API + Algolia HN Search [V/S] | Public APIs; content belongs to authors; attribution requested by Algolia [S] **[A — HN terms for commercial reuse not read]** | None | Free | Algolia: 10,000 req/h/IP [V]; Firebase: "no rate limit" [S] (be polite) | Stories/comments, author, time, text, thread tree | None specific for reading; replies are manual | Low | **P0** | **Integrate** (monthly freelancer thread + keyword search) |
| **Manual Capture** | User pastes URL/text (PWA share target) | N/A — user-initiated | Supabase session | Free | N/A | Whatever the user provides; **LeadClaw does not fetch LinkedIn/Reddit URLs** | None — human is the collector | Low | **P0** | **Integrate** (covers LinkedIn, Reddit, Indie Hackers, anything) |
| **LinkedIn** | No general post-search API [V]; vetted partner programs only [V] | Scraping/bots prohibited [V] | — | — | — | — | **Prohibited:** bots, automated messaging/connection requests, third-party copying [V] | — | — | **Exclude automation. Manual Capture only.** |
| **Reddit** | Data API gated by approval + contract [S]; RSS ended [S] | Written approval + contract required [S/V policy name] | OAuth (approval first) | Reported $0.24/1k calls (2023 figure); contract-based; ~$12k/mo floor reported [S] | 100 QPM free non-commercial [S] | — | No AI training; deletion duties; one app per use case [S] | High (and likely unobtainable) | P2 | **Exclude for MVP; revisit only with a written agreement** |
| **Freelancer.com** | Official REST API `…/api/projects/0.1/` [S] | **[A — terms not read]**; platform norms discourage off-platform contact | OAuth 2.0 app [S] | Free **[A]** | **[A — not found]** | Project title/description/budget/bids/client country [S] | Bids/messages must follow platform rules; no mass bidding | Medium | **P1** | **Integrate after terms review**; output = bid/proposal *drafts*, human submits |
| **Upwork** | GraphQL API (`api.upwork.com/graphql`), approval required [V/S] | Commercial API use only for selected partners [S] | OAuth 2.0 after approval | Free **[A]** | **[A]** | Job search, profiles, messages (scoped) | **Scraping and job-watcher bots prohibited; no proposal spamming** [V] | Medium–High | P2 | **Defer.** Interim: Inbox source (user's own job-alert emails) |
| **RSS / job boards** (RemoteOK, WWR) | Public JSON/RSS [S] | RemoteOK: attribution; **WWR: use API-exposed data only; storing/scraping prohibited; don't bypass apply flow** [V] | None | Free | Be gentle [V] | Job listings (mostly employment, weak buying intent) | Storage prohibited (WWR) | Low | P2 | **Exclude from MVP** (low intent, storage conflicts). Keep generic RSS adapter for blogs/alerts |
| **Public web search** | Brave Search API [V]; (Bing retired; Google CSE closing) [S] | Brave: **terms reportedly bar storing/caching beyond transient and AI training** [S] | API key | **$5/1,000 requests; $5 free credit/month (~1,000 requests); card required** [V] | 50 req/s (Search plan) [S] | URLs, titles, snippets | Respect result-use terms | Low | P1 | **Defer to V1; pointer-only** (store URL + our own derived fields, re-query to display) |
| **Public company websites** | Polite fetch of contact/about pages for *already-qualified* leads | Per-site terms + `robots.txt` | None | Free | Self-imposed (≤ 1 req/s/host) | Public emails/forms/links | Obey `robots.txt`; no CAPTCHA bypass; SSRF-guarded | Medium | P1 | **Integrate in research stage only** (no bulk crawling) |
| **Indie Hackers** | **No documented public API found [A]** | — | — | — | — | — | Unknown; treat as no automation | — | P2 | **Manual Capture only** |
| **Inbox (user's own alerts)** | Gmail API read-only on user's mailbox | User's own data | OAuth (restricted scope) | Free | Gmail quotas | Alert emails from Upwork/Freelancer/LinkedIn/Google Alerts | Parse only what is delivered to the user | Medium | P1 | **Integrate in V1** (shares OAuth with reply tracking) |

## 5. Verification ledger
| Claim | Evidence | Label |
|---|---|---|
| X per-resource prices, 3M cap, owned reads $0.001, deduplication per UTC day, spending limits, auto-recharge | `docs.x.com/x-api/getting-started/pricing.md` (fetched in full) | **V** |
| X automation limits (no unsolicited DMs, no keyword-triggered replies, no website scripting) | `help.x.com/en/rules-and-policies/x-automation` ("Updated April 2026") and `docs.x.com/developer-guidelines.md` | **V** |
| X must honour deletes/edits/protected status; batch-compliance endpoints exist | `docs.x.com/x-api/x-api-v2/compliance/batch-compliance` | **V** (pay-per-use cost of compliance endpoints **not found**) |
| X 450/15 min search limit, 7-day window | Third-party pricing guides | **S** |
| LinkedIn §8.2 bans bots, automated messaging, third-party copying | `linkedin.com/help/linkedin/answer/a1341387` | **V** |
| LinkedIn API approval model | LinkedIn developer terms and doc excerpts | **V/S** |
| Reddit timeline (31 Oct 2026, 13 Nov RSS, 12 Jan 2027, Mar 2027) | TechCrunch (30 Sep 2026), Unite.AI, TechRepublic, Decrypt, MediaPost, CPO Magazine | **S** (Reddit's own posts not fetched) |
| Reddit $0.24/1k | 2023 figure repeated by many; not currently offered self-serve | **S** |
| HN Algolia 10,000 req/h/IP | `hn.algolia.com/api` | **V** |
| Upwork bans scraping/job-watcher bots; API key approval | `support.upwork.com/…/43342677368467` | **V** |
| Upwork commercial API = selected partners | iTechGuides summary | **S** |
| WWR API terms | `weworkremotely.com/api-terms-and-guidelines` | **V** |
| Brave pricing | `api-dashboard.search.brave.com/documentation/pricing` | **V** |
| Brave storage/AI restriction | Competitor comparison page (You.com) | **S** — verify in Brave ToS |
| Bing retired; Google CSE closing 1 Jan 2027 | The Register; Brave/Parallel articles | **S** |
| Freelancer.com API details | Third-party catalog entries | **S** — read `developers.freelancer.com` before Phase 3 |

## 6. Connector interface (conceptual — not implementation)
```text
SourceConnector
  id, version
  policy: SourcePolicy
  healthCheck()            -> {status: ok|degraded|down, detail, checkedAt}
  checkRateLimit()         -> {remaining, resetAt, budgetRemaining}
  search(spec, cursor?)    -> Page<RawItem> {items[], nextCursor?, costUnits}
  fetchItem(ref)           -> RawItem | Gone        // re-check freshness/deletion
  checkAvailability(refs)  -> [{ref, available|deleted|protected|withheld}]
  normalize(raw)           -> NormalizedPost

SourcePolicy (declared per connector, code-reviewed, hot-switchable)
  allowedUses:        [discover, research]            // never "auto_message" for X/LinkedIn
  autoSendAllowed:    false
  contentStorage:     full | excerpt | pointer        // WWR, Brave -> pointer
  retentionDays:      n                               // Reddit-style 48h deletion duty if ever enabled
  mustHonorDeletes:   true|false                      // X: true
  aiTrainingAllowed:  false                           // always false
  attribution:        text|null
  dailyBudget:        {unit: posts|requests, max: n}
```
**Error taxonomy** (every adapter maps provider errors to these): `RateLimited(resetAt)` · `AuthExpired` · `BudgetExhausted` · `PolicyBlocked` · `Transient` (5xx/timeouts) · `Permanent` (4xx) · `SchemaDrift` (response shape changed).

## 7. Operational design
| Concern | Design |
|---|---|
| **Pagination** | Opaque cursor stored per `(search_query, source)`; X uses `since_id`/`next_token`; HN uses `created_at_i` ranges (Algolia caps ~1,000 hits/query → slice by time) [S] |
| **Retries** | `Transient`: exponential backoff + jitter, max 5; `RateLimited`: wait until `resetAt`; `Permanent`: no retry, alert; all via queue, so restarts are safe |
| **Circuit breaker** | 5 consecutive failures → source `degraded`, discovery skips it, notification sent, probe every 15 min |
| **Scheduling** | X: every 2–4 h in waking hours; HN: every 1 h (items are few); Freelancer.com: every 1–2 h; Inbox: every 15 min; research/verification: on demand |
| **Source health** | `sources.health`, `last_success_at`, `consecutive_failures`, `cost_today`; dashboard tile + Telegram alert (acceptance criterion: "report errors when a source becomes unavailable") |
| **Deleted posts** | Pre-send `checkAvailability` (X re-lookup; HN Firebase `deleted/dead`); on `deleted` → lead `source_deleted`, drafts cancelled, content purged per policy |
| **Budget guard** | Central ledger (`integration_events`/usage ledger) accumulates *billable resources*; discovery refuses calls that would exceed the daily cap |

## 8. X cost model (verified unit prices × assumptions)
Reads are billed **per post returned**, not per request [V]. A 100-post page costs $0.50.

| Daily post reads | Monthly (30 d) | Notes |
|---|---|---|
| 100 | **$15** | Tight queries, `since_id` |
| 200 | **$30** | **Suggested MVP cap** |
| 500 | $75 | Only if precision is proven |
| 1,000 | $150 | Not recommended |

Cost controls: precise queries (`lang:`, `-is:retweet`, `-is:reply`, intent phrases), `since_id`, **never re-read old posts** (24 h UTC dedup is a "soft guarantee" [V]), request user objects only for *qualified* leads (user reads are $0.010 each [V]; **whether expansions are billed as user reads is unverified — measure in a Phase 3 spike**), console **spending limit** as the final backstop [V], don't read DMs for reply tracking (DM event read $0.010 each [V]; the user handles X replies in the X app).

## 9. Manual Capture (design)
Dashboard "Add lead" box + PWA share-target on the phone: paste URL, optionally paste the text. LeadClaw stores *what the user supplied* and the URL, runs the same extraction/scoring, drafts a reply, and the **user** posts it. LeadClaw never calls LinkedIn/Reddit/Indie Hackers on the user's behalf. This is the compliant answer to "LinkedIn and Reddit are highest priority".

## 10. Alternatives
Paid scraping vendors (Apify actors, "LinkedIn data" APIs): rejected — they transfer the terms risk (LinkedIn pursued scrapers; Proxycurl reportedly shut down in 2025 citing legal pressure [S]) and conflict with brief rule "no unauthorized scraping". Third-party X data resellers: cheaper per read [S] but sit outside X terms; **not recommended**; flagged for user decision only if X cost proves prohibitive.

## 11. Risks
Platform-term drift · Reddit may announce commercial paths later · X price changes (changed Feb and Apr 2026 [V]) · HN commercial-reuse terms unread · Freelancer.com terms unread · Brave storage terms unverified.

## 12. Open questions
1. Approve X budget (≤ $30/month) and the "human sends X replies" rule?
2. Read Freelancer.com developer terms before committing P1?
3. Is any Reddit use acceptable via Manual Capture only? (assumed yes)

## 13. References
X pricing https://docs.x.com/x-api/getting-started/pricing.md · X automation https://help.x.com/en/rules-and-policies/x-automation · X guidelines https://docs.x.com/developer-guidelines.md · X compliance https://docs.x.com/x-api/x-api-v2/compliance/batch-compliance · LinkedIn https://www.linkedin.com/help/linkedin/answer/a1341387 · LinkedIn API terms https://developer.linkedin.com/legal/api-terms-of-use · Reddit (news) https://techcrunch.com/2026/09/30/reddit-is-killing-rss-feeds-ending-public-api-access-because-of-ai-bots/ , https://www.unite.ai/reddit-sets-dates-to-retire-rss-feeds-and-close-public-api-access/ , https://www.cpomagazine.com/digital/reddits-2026-api-changes-what-enterprise-data-and-privacy-teams-need-to-know/ · Reddit policy https://support.reddithelp.com/hc/en-us/articles/42728983564564-Responsible-Builder-Policy · HN https://hn.algolia.com/api · Upwork https://support.upwork.com/hc/en-us/articles/43342677368467-Use-bots-and-other-automation-properly · WWR https://weworkremotely.com/api-terms-and-guidelines · Brave https://api-dashboard.search.brave.com/documentation/pricing · Google CSE shutdown https://brave.com/learn/google-api-shutdown/ · Bing retirement https://www.theregister.com/2025/05/15/bing_search_apis_retired/ · Freelancer.com https://developers.freelancer.com/ (not fetched)
