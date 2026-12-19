# How to Run LeadClaw AI Locally

LeadClaw AI is a pnpm monorepo with two processes. Most day-to-day work only needs the web app.

| Process | Folder | Start command | Address |
|---|---|---|---|
| Web dashboard (Next.js) | `apps/web` | `npm run dev` | http://localhost:3000 |
| Worker (background jobs) | `apps/worker` | `npm run worker:dev` | No web page. Logs only |

Run both commands from the repository root, `D:\ai`. `npm run` only starts the scripts. Those scripts call pnpm, so pnpm must be installed.

---

## 1. Prerequisites

- **Node.js 22.12 or newer.** `.nvmrc` says `22`. Check with `node -v`.
- **pnpm.** The root `package.json` pins the version, so enable Corepack:

  ```powershell
  corepack enable
  pnpm -v
  ```

  If `corepack enable` fails with a permission error, reopen PowerShell as administrator and run it again.

- **Git.** Optional, for working with the repository.
- **Docker Desktop and the Supabase CLI.** Only needed for a local database. Not needed to start the web app.

---

## 2. Install dependencies

```powershell
cd D:\ai
pnpm install
```

Use **pnpm, not npm**. The workspace uses `workspace:*` references and `pnpm-lock.yaml`, which npm does not understand. If you already ran `npm install`, delete `D:\ai\node_modules` and run `pnpm install` again.

---

## 3. Environment files

Two files hold configuration. Both already exist in this repository. Create one only if it is missing. Keep both out of git, and never paste their values into chat or screenshots.

### `apps/web/.env.local` (required for the web app)

```dotenv
NEXT_PUBLIC_SUPABASE_URL=<Supabase project URL>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<Supabase publishable key>
APP_BASE_URL=http://localhost:3000
```

- **Hosted Supabase project:** the URL looks like `https://<project-ref>.supabase.co`.
- **Local Supabase (`supabase start`):** the URL is `http://127.0.0.1:54321`. Use the anon key that `supabase start` prints.
- Use the publishable (anon) key only. The `service_role` key must never appear in this file.

### `.env` in the repository root (required for the worker)

Create it only if it is missing:

```powershell
if (-not (Test-Path .env)) { copy .env.example .env }
```

Set `DATABASE_DIRECT_URL` to a direct or session-mode Postgres connection string. Do not use the pooled connection on port 6543.

- **Local Supabase:** `postgresql://postgres:postgres@127.0.0.1:54322/postgres`

Leave other values blank until a feature needs them. `ANTHROPIC_API_KEY` is read only when AI code runs. Keep `SENDER_MODE=dry_run`.

Restart the dev servers after you change either file. Next.js reads them at startup.

---

## 4. Start the web app

```powershell
cd D:\ai
npm run dev
```

This runs `pnpm --filter @leadclaw/web dev`, which starts `next dev`. Open http://localhost:3000.

- Keep port 3000 free. `APP_BASE_URL` and the Supabase redirect URLs are fixed to it, so sign-in links break on another port.
- Signed-out visitors who open `/dashboard` are sent to `/sign-in`.

---

## 5. Start the worker (optional for UI work)

In a second terminal:

```powershell
cd D:\ai
npm run worker:dev
```

The worker runs in watch mode and restarts when files change. A healthy start logs `worker started; no jobs registered yet`. Stop it with Ctrl+C.

---

## 6. Sign in

Sign-in is passwordless. Enter your email, then either type the six-digit code or click the link in the email. Either one takes you to `/dashboard`.

This needs Supabase Auth configured for localhost (section 8).

---

## 7. Checks

| Command | What it checks |
|---|---|
| `pnpm --filter @leadclaw/web typecheck` | TypeScript for the web app |
| `pnpm --filter @leadclaw/web lint` | ESLint for the web app |
| `pnpm --filter @leadclaw/web build` | Production build. The first build needs internet to fetch fonts |
| `pnpm typecheck`, `pnpm lint`, `pnpm test` | All packages |
| `pnpm format:check` | Prettier |
| `pnpm validate` | Typecheck, lint, test and build together |
| `pnpm --filter @leadclaw/web exec playwright install chromium` | One-time setup for browser tests |
| `pnpm test:e2e` | Browser tests for signed-out behaviour |
| `pnpm --filter @leadclaw/db test` | Database rule tests. Needs `supabase start` and `TEST_DATABASE_URL`. Skipped without it, and a skipped suite is not a passing suite |

---

## 8. Supabase settings for sign-in

Set these in the Supabase dashboard. For the local stack, use `supabase/config.toml`.

- **Authentication → URL Configuration:** Site URL `http://localhost:3000`. Redirect URL `http://localhost:3000/auth/callback`.
- **Authentication → Email Templates:** paste the contents of `supabase/templates/sign-in.html` into Magic Link and Confirm Signup. It must contain `{{ .Token }}` so the six-digit code appears.
- **Authentication → Sign In / Providers:** email sign-up enabled, code length 6.
- The built-in email sender allows only a few emails an hour. Wait, or configure custom SMTP.

**Check the project first.** `apps/web/.env.local` points at project ref `zghgnnsnearnshovzkbn`, but `docs/setup/owner-steps.md` links project `lfgunedhnzpvxmvypaxp`. If these are different projects, the web app and the migrations point at different databases. Confirm which project is yours before you sign in.

---

## 9. Troubleshooting

| Problem | Fix |
|---|---|
| `pnpm` is not recognized | Run `corepack enable`, then open a new terminal |
| `npm install` fails on `workspace:` | Use `pnpm install` instead |
| Error naming an env variable, such as `NEXT_PUBLIC_SUPABASE_URL must be a full URL` | Fix that value in `apps/web/.env.local`. URLs need `http://` or `https://` |
| `worker configuration invalid; set DATABASE_DIRECT_URL in .env` | Set `DATABASE_DIRECT_URL` in the root `.env` |
| Port 3000 already in use | Stop the other process that uses it |
| CSS or Tailwind error from Turbopack | Not verified yet. `docs/setup/getting-started.md` suggests switching to `@tailwindcss/postcss` |
| Build fails while downloading fonts | Check your internet connection and run the build again |
| Strange behaviour after edits | Stop the dev server, delete `apps/web/.next`, and start it again |
| Sign-in email never arrives | Check the rate limit, the spam folder, and section 8 |

---

## 10. Current status

Read this before you assume something works. `docs/frontend/BUILD-LOG.md` records that entries 001 through 003 were written without running `pnpm dev`, typecheck, lint, build or tests. The worker registers no jobs yet. Manual capture, which saves a post and its lead, has not been tested end to end.

So the first run is the first real verification. Report any errors and fix them.
