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
