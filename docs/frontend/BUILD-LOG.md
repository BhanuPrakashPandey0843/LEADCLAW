# Frontend build log

Entries are in order, oldest first. Each entry records what changed, why, what was checked, and what is still open. Read the latest entry first when picking up the work.

---

## 001: Design foundation and first screens

Date: 2026-12-17
Scope: front end only. No data logic, server actions, migrations or packages were changed.

### Goal

Set up the front-end foundation and build the first real UI: a consistent app shell, navigation, the Overview screen, and a design direction that is distinct for a lead-hunting tool. Later features then plug into one frame instead of each inventing its own.

### Starting point

The web app already had sign-in, Overview, Profile and Searches, on Next.js 16.5.1 with `cacheComponents` enabled, Tailwind 4.3.3, and the default neutral theme. Navigation was a top bar with three links. Pages used plain 2xl headings. Nothing about the look was specific to LeadClaw.

### What changed

| File | Change | Why |
|---|---|---|
| `app/globals.css` | Rewritten. Adds the "field ledger" palette in light and dark, the display token, the dot-grid background, the one entrance motion, the focus ring, and a reduced-motion guard | One place for colour, type and motion |
| `app/layout.tsx` | Adds Fraunces as a display face beside Geist and Geist Mono | Gives titles and figures a distinct voice |
| `components/ui/card.tsx` | Surfaces use the new `surface` token and a 16px radius. Titles use the display face. Badges use the moss and ochre tokens | Existing components inherit the new look without edits |
| `components/brand/brand-mark.tsx` (new) | `BrandMark` (three claw strokes, ember middle) and `Wordmark` | Brand identity |
| `components/dashboard/page-header.tsx` (new) | Eyebrow, display title and summary used on every signed-in page | Consistent page tops |
| `components/dashboard/trail.tsx` (new) | Six-stage pipeline preview, drawn as a trail, with dash counts | Shows the product's shape and makes an empty state read as empty |
| `components/dashboard/dashboard-nav.tsx` (new) | `DashboardNav` (desktop rail, client) and `DashboardNavBar` (phone strip) | Navigation that scales to about ten pages |
| `lib/navigation.ts` (new) | Nav groups from the README page list. Planned pages have no link | Keeps the rail in one place and avoids dead links |
| `app/dashboard/layout.tsx` | Replaced the top bar with a desktop rail and a phone top bar. Adds the approval note | Shell for the whole app. Shows the safety rule on every page |
| `app/dashboard/page.tsx` | Rebuilt Overview: header, trail, readiness and searches status, three principles | First real screen |
| `app/sign-in/page.tsx` | Brand mark, display heading, card-style form panel. Logic unchanged | Brand consistency on the first screen a visitor sees |
| `app/dashboard/searches/page.tsx` | New `PageHeader` and a 16px radius on the loading skeleton. Everything else unchanged | Consistent page tops |
| `app/dashboard/profile/page.tsx` | New `PageHeader` and a 16px radius on the loading skeleton. Everything else unchanged | Consistent page tops |
| `docs/frontend/DESIGN-SYSTEM.md` (new) | The design direction, tokens, type scale, layout, navigation, motion, accessibility rules, components, and open questions | Reference for every later screen |
| `docs/frontend/BUILD-LOG.md` (new) | This log | Record of progress |

### Decisions and reasons

- **Direction: "field ledger".** Lead tracking is a logbook of entries with evidence. Paper, ink and one accent fit that, and they are not the generic look of most dashboards.
- **Kept the existing token names** (`background`, `foreground`, `muted`, `border`, `primary`). Existing components keep working and only change in appearance.
- **Desktop rail, not a top bar.** The product will have about ten pages. A top bar can't hold them without crowding.
- **Planned pages are shown as "Soon", not linked.** A rail that leads to missing pages reads as broken.
- **Overview shows dashes, not zeros.** Zeros would suggest the system ran and found nothing. A dash says no data has arrived yet.
- **Entrance motion in CSS.** The Overview is a server page, so CSS is the simpler choice. `MotionConfig` remains in place for the Motion library when a feature needs it.
- **Approval note in the rail.** The human-approval rule is the product's main safety promise, so it is visible on every page.

### Not changed on purpose

- Forms on the Searches and Profile pages keep their fields and logic. They inherit the new colours and fonts, but their layouts were not reworked. That is a later step.
- No new data is read. The Overview still reads the profile and searches through the existing loaders.
- The README still says there are no features or migrations. It is out of date and was not edited in this step.

### Verification

- Read the bundled Next.js 16 documentation before writing code, as `apps/web/AGENTS.md` requires. Checked the `next/font` API for Google fonts, instant navigation, and the rule that per-request data must sit inside `Suspense` under `cacheComponents`.
- Kept every Supabase read inside `Suspense`. The shell, the trail and the principles are static.
- Checked contrast by hand for the main text and button pairs. Results are in `DESIGN-SYSTEM.md` section 3.
- **Not run.** This session cannot run `pnpm dev`, `next build`, `tsc`, ESLint or Playwright on `D:\ai`. Treat this entry as unverified until those are run.

### To run and check

From the repository root:

1. `pnpm --filter @leadclaw/web typecheck`
2. `pnpm --filter @leadclaw/web lint`
3. `pnpm --filter @leadclaw/web build`. Needs internet access on the first build, because Geist and Fraunces are downloaded and self-hosted at build time.
4. `pnpm --filter @leadclaw/web dev`, then open `/dashboard` and check it at desktop width and at a phone width (about 390px), with the operating system in light mode and in dark mode.
5. Tab through the rail and the top bar, and confirm the focus ring is visible.
6. Check that the sign-in page still sends the link and shows the error notices.

Report any dev-server warnings about instant navigation or `Suspense`. With `cacheComponents` on, these are expected to be few, but they have not been seen yet.

### Known risks

- Fraunces and Geist are fetched at build time. A build without internet access will fail on the font download.
- The Overview's `Status` block is the only data-dependent part. If the session is missing, the page relies on the existing middleware redirect, as before.
- The phone top bar's horizontal strip has not been checked on a real device.

### Open questions for the team

1. Confirm the no-icons policy for v1 (see `DESIGN-SYSTEM.md` section 11).
2. Confirm the claw mark and the "AI" tag in the wordmark.
3. Decide on a manual light and dark toggle.

### Next

1. Run the checks above and fix anything they report.
2. Check the `raw_posts` table in the migrations, since Manual Capture needs it.
3. Build Manual Capture on the Discover page: paste a post's URL and text, save it with its source link, reject duplicates, and list it. This is the first real data path and should use the same page header, card and empty-state patterns.

---

## 002: Sign-in and sign-up

Date: 2026-12-17

- Added a 6-digit email code beside the magic link, so sign-in works when email is read on another device.
- Added `/sign-up` (same passwordless flow) and a shared `AuthShell`.
- Signed-in visitors are redirected away from the auth screens.
- `supabase/config.toml` now allows the callback URL and uses `supabase/templates/sign-in.html`. A hosted Supabase project needs the same settings entered in its dashboard.
- Replaced the outdated home e2e test, which expected a heading that no longer exists.
- **Not run.** Typecheck, lint, build, e2e and a real sign-in are still to be checked.

---

## 003: Sign-up, manual capture, and the lead pages

Date: 2026-12-18
Scope: sign-up and sign-in, the manual capture backend, the Discover, Qualified leads and lead detail pages, and two form fixes. Database changes are in migration `20261218100000_manual_capture.sql`.

### What changed

| File | Change | Why |
|---|---|---|
| `packages/core/src/capture.ts` (new) | Link canonicalization, text normalization, the capture form rules | One place for the rules that decide whether a post is a repeat |
| `packages/core/src/capture.test.ts` (new) | Tests for the rules above | Runs with `pnpm --filter @leadclaw/core test` |
| `supabase/migrations/20261218100000_manual_capture.sql` (new) | `capture_manual_post`: records a post and its lead in one transaction, and recognises repeats | Atomic capture, enforced by the database |
| `supabase/templates/sign-in.html` (new) | Email template with the six-digit code | The config referenced this file, which was missing |
| `apps/web/components/auth/email-code-form.tsx` (new) | Shared sign-in and sign-up: email, then code or link, with resend and change email | Sign-in had no code field, and sign-up had no page |
| `apps/web/app/sign-up/page.tsx` (new) | Sign-up page | The browser tests expected it |
| `apps/web/app/sign-in/*` | Uses the shared form; links to sign-up | One flow for both |
| `apps/web/lib/form-submit.ts` (new) | `handOff`: submits through a handler | Keeps typed values when the server returns an error |
| `apps/web/app/dashboard/discover/*` (new) | Capture form, recent captures, server action | First real data path |
| `apps/web/app/dashboard/leads/*` (new) | Qualified leads list and lead detail | Shows captured leads once scoring exists |
| `apps/web/lib/leads.ts`, `format.ts`, `lead-labels.ts` (new) | Read-only loaders and display labels | Keeps pages thin |
| `apps/web/components/ui/local-time.tsx` (new) | Timestamps in the viewer's time zone | The server cannot know the viewer's zone |
| `apps/web/app/dashboard/error.tsx`, `not-found.tsx` (new) | Error and not-found pages | Edge cases must not show raw errors |
| `apps/web/app/dashboard/profile/profile-form.tsx`, `searches/search-form.tsx` | Submit through `handOff` | Fixes lost input after a validation error |
| `apps/web/app/dashboard/searches/*` | Confirmation before deleting a search | Deletion cannot be undone |
| `apps/web/lib/navigation.ts` | Discover and Qualified leads are live | Matches the pages that now exist |
| `apps/web/e2e/sign-up.spec.ts` (new) | Signed-out checks for sign-up and the new pages | No account needed |
| `.env.example` | Adds the `NEXT_PUBLIC_` names the web app reads | The root example used different names |
| `docs/setup/owner-steps.md` (new) | Owner checklist with status | Tracks what needs you |

### Decisions and reasons

- **Forms use `handOff`, not `action`.** React clears uncontrolled fields after any form action, including one that returned a validation error. Submitting through a handler keeps what the member typed. The cost is that forms need JavaScript. This is acceptable for a signed-in dashboard.
- **A repeat is recognised in the database.** The same link returns the existing lead. The same text under a new link joins the existing lead. Two saves racing each other fail with a unique-violation, which the page reports as already saved.
- **Lead status changes are not in this step.** Captured posts stay `discovered` until scoring exists. Qualified leads is empty by design.
- **Sign-up and sign-in are one flow.** Accounts are created on first verified sign-in. The sign-up page says so.

### Verification

- The migration applied to the hosted project without errors. Function bodies are checked for syntax when created, but column and logic errors show only when the function runs. Treat the capture function as untested until a capture succeeds.
- Not yet run: `pnpm` checks, browser tests, database rule tests, and the manual capture flow.

### Known gaps

- Outreach, CRM pipeline, Follow-ups and Analytics are still planned. They depend on scoring, drafting, approval and sending.
- Database rule tests for `capture_manual_post` are not written. They need the local stack and Docker.
- A signed-in browser test needs a seeded account. Not built yet.
- A member with no workspace would see "Your session has ended" on capture. The workspace is created at sign-in, so this should not happen in normal use.
- The navigation highlights Qualified leads while viewing a lead opened from Discover.
- The 002 entry above (dated 2026-12-17) mentions an `AuthShell` and a `/sign-up` page. When this step started, the repository had no `AuthShell` component and no sign-up page, so that entry does not match the code. Check it against the code before relying on it.

### Next

1. Finish the owner checklist: email template, auth URLs, email sign-up, Chromium.
2. Run the checks listed in `docs/setup/owner-steps.md` and send the output.
3. Manually test the flow, then fix what it reveals.
4. Write database tests for `capture_manual_post` when Docker is available.

