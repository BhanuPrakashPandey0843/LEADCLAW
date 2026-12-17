# LeadClaw design system

Status: in use from 2026-12-17. Tokens live in `apps/web/app/globals.css`. Change a token there, never in a component.

## 1. Direction: the field ledger

LeadClaw tracks a hunt. It finds people who need a developer, judges each post, approaches the good ones, and follows up. The interface is built like a field notebook: warm paper, dark ink, a faint dot grid, and one signal colour that marks where attention is needed. Each lead is an entry in a log with its receipts attached.

Generic SaaS dashboards look alike: purple gradients, glass cards, grids of identical icons, default grey. This design avoids all of them on purpose. The result should feel like a tool made for one job by someone who cares about the details.

What we avoid: gradients, glassmorphism, emoji, stock illustrations, icon grids, and the default neutral theme.

### Principles

1. **The data is the decoration.** Figures, timelines and evidence carry the visual weight. Ornament is limited to the brand mark and the dot grid.
2. **One accent.** Ember means "look here" or "act here". It is never used for decoration.
3. **Say what happens next.** Empty states name the next step. They never leave a blank panel.
4. **Missing is shown, not hidden.** No data shows a dash, not a zero, so an empty workspace reads as empty rather than broken.
5. **Show the safety.** The approval rule is visible on every page, in the rail, not buried in settings.
6. **Calm, specific language.** Say what the thing does. Avoid hype ("Supercharge your pipeline!").

## 2. Brand mark

Three claw strokes in the current text colour, with the middle stroke in ember. It is decorative: assistive technology skips it, and the wordmark "LeadClaw" with its small mono "AI" carries the name. The mark is the only illustration in the product.

Source: `components/brand/brand-mark.tsx` (`BrandMark`, `Wordmark`).

## 3. Colour

Values are given as light / dark. The dark values apply when the operating system is set to dark mode. There is no manual toggle yet.

| Token | Light | Dark | Used for |
|---|---|---|---|
| `background` | `#f4efe4` | `#14130f` | Page paper |
| `surface` | `#fbf8f1` | `#1c1b16` | Cards, the active nav item, the search field panel |
| `foreground` | `#1a1812` | `#f1ebdd` | Primary text |
| `muted-foreground` | `#6e675a` | `#a69e8c` | Secondary text, descriptions, labels |
| `border` | `#ddd5c3` | `#36332b` | Hairlines and card edges |
| `muted` | `#ebe5d6` | `#27251e` | Hover fills, skeletons, neutral badges |
| `ember` / `primary` | `#b8421c` | `#f0704a` | Primary buttons, focus ring, the start node, links, the one accent |
| `ember-soft` | `#f4dccf` | `#3a2119` | Soft accent fills |
| `moss` | `#2f6b4c` | `#7cc29a` | Done, ready, approved |
| `moss-soft` | `#d7e8dc` | `#1d3428` | Positive badges |
| `ochre` | `#7d5210` | `#e3b35c` | Needs attention, incomplete |
| `ochre-soft` | `#f1e2bf` | `#3a2e16` | Warning badges |

Contrast. Ratios below were estimated by hand from the hex values and should be confirmed with a contrast checker before release. Body text on paper is about 4.9:1, the ember text on paper about 4.8:1, and the label on an ember button about 5.2:1. All meet WCAG AA for normal text. Dark mode body text is above 6:1.

## 4. Typography

| Face | Token | Role |
|---|---|---|
| Fraunces (variable) | `font-display` | Page titles, card titles, section headings, large summary figures, the wordmark, principle titles |
| Geist | `font-sans` | Body text, controls, navigation, descriptions |
| Geist Mono | `font-mono` | Eyebrows, group labels, status tags ("Soon"), trail counts, numerals, and later IDs and hashes |

Scale in use:

| Role | Classes | Notes |
|---|---|---|
| Eyebrow | `font-mono text-xs uppercase tracking-[0.2em] text-ember` | Sits above every page title |
| Page title | `font-display text-4xl md:text-5xl leading-[1.05]` | One per page |
| Section heading | `font-display text-2xl tracking-tight` | |
| Card title | `font-display text-xl` | Via `CardTitle` |
| Body | `text-sm` or `text-base leading-relaxed` | Descriptions use `text-muted-foreground` |
| Figure | `font-display text-6xl` (headline count) or `font-mono text-2xl` (trail) | |
| Caption | `text-xs` | Notes and hints |

## 5. Layout

- **Desktop (768px and up):** a fixed 256px rail on the left holds the wordmark, the navigation, the approval note and the account. Content sits in a column up to 1152px wide with generous margins.
- **Phone and narrow screens:** a sticky top bar holds the wordmark and sign-out. A horizontal strip beneath it holds the navigation and scrolls sideways rather than wrapping.
- **Rhythm:** page headers end with a hairline. Sections are separated by 56px on every screen size, and grids use 24px gaps.
- **Radius:** cards 16px, controls 6px, pills fully round.
- **Dot grid:** a 24px dot grid sits behind the whole page at very low contrast, like squared paper. Keep it faint. Solid panels cover it where text is dense.

## 6. Navigation

Navigation is data-driven from `lib/navigation.ts`, which follows the page list in README section 11.

- A page that exists has an `href` and is a live link. The current page gets `aria-current="page"`, an ember edge and a surface fill.
- A page that is planned but not built has `href: null`. It is shown with a "Soon" tag and is not a link, so the rail never leads to a dead page.
- When a page ships, set its `href` in `lib/navigation.ts`. Nothing else needs to change.

Live now: Overview, Searches, Profile. Planned: Discover, Qualified leads, Outreach, CRM pipeline, Follow-ups, Analytics.

## 7. Motion

- One entrance motion: `.rise`, a 700 ms fade with an 8px rise, using the `cubic-bezier(0.2, 0.7, 0.2, 1)` curve.
- Stagger uses an inline `animationDelay` of 90 ms per step, as in the trail.
- Only `opacity` and `transform` animate.
- Reduced motion. When the operating system asks for reduced motion, every animation and transition collapses to near-instant. Elements still end in their final, visible state.
- Never animate data updates, and never delay the response to a user action.

Motion is CSS for now. `MotionConfig` in `components/providers.tsx` already respects reduced motion for Motion components, which will be added when a feature needs them (for example the approval queue).

## 8. Accessibility rules

- Focus. Every focusable element shows a 2px ember outline with a 2px offset (set globally in `globals.css`).
- Current location. Use `aria-current="page"` on the active nav link.
- Decoration. Purely visual marks (dots, the brand mark, accent rules) are `aria-hidden="true"`. Their meaning is repeated in text.
- Missing data. Show the dash and a screen-reader phrase: `—` with `sr-only` "none yet". Never show a silent zero for data that has not arrived.
- Status. Readiness items read "(done)" or "(missing)" to screen readers, not just colour.
- Targets. Navigation rows and buttons are at least 36px tall.
- Landmarks. Each page has one `h1`. The rail is `nav aria-label="Main"`.

## 9. Components

| Component | File | Purpose |
|---|---|---|
| `BrandMark`, `Wordmark` | `components/brand/brand-mark.tsx` | The mark and the name lockup |
| `PageHeader` | `components/dashboard/page-header.tsx` | Eyebrow, title and summary at the top of each page |
| `Trail` | `components/dashboard/trail.tsx` | The six-stage pipeline preview with dash counts |
| `DashboardNav`, `DashboardNavBar` | `components/dashboard/dashboard-nav.tsx` | The desktop rail and the mobile strip |
| `Card`, `CardTitle`, `CardDescription`, `Badge` | `components/ui/card.tsx` | Surfaces and status badges |
| `Button`, `Input`, `Textarea`, `Field` | `components/ui/` | Controls (unchanged this step, they pick up the new tokens) |
| Navigation config | `lib/navigation.ts` | Rail groups and planned pages |

## 10. Rules for new UI

1. Use tokens. No hex values in components. If a colour is missing, add a token in `globals.css` in both light and dark.
2. Use `PageHeader` at the top of every signed-in page, and only one `h1` per page.
3. New cards use `Card`, so they pick up the surface colour and radius.
4. Keep the server/client boundary tight. Components are server components unless they need state or hooks. `DashboardNav` is a client component because it reads the path.
5. Under `cacheComponents`, any read of the session or cookies sits inside `<Suspense>`. The shell and static content stay outside it.
6. No icon library in v1. Text labels, the mark, and typographic marks such as the dash and numerals do the work. Confirm this policy with the team before adding icons.
7. Empty states name the next action and link to it.
8. Dates, money and counts use mono numerals so columns align.

## 11. Open questions

1. Confirm the no-icons policy for v1.
2. Confirm the claw mark and the "AI" tag in the wordmark.
3. Decide whether to add a manual light and dark toggle or keep following the operating system.
4. Decide the density for the leads table (it will be the densest screen) before building it.
