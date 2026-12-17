# Web app setup

The web app is the dashboard: sign-in, the profile editor and search settings. It talks to
Supabase directly on behalf of the signed-in user, so the database's row level security
protects every read and write.

## 1. Environment

Create `apps/web/.env.local` (never commit it):

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key printed by `supabase start`>
APP_BASE_URL=http://localhost:3000
```

Use the anon key only. The service role key belongs to the worker and must never be placed
in this file or in any browser-visible variable.

## 2. Supabase Auth settings

In the Supabase project (or the local stack), under Authentication, URL configuration:

- Site URL: the same value as `APP_BASE_URL`.
- Redirect URLs: add `${APP_BASE_URL}/auth/callback`.

Sign-in is by one-time email link. Locally, `supabase start` runs a mail inbox at
`http://127.0.0.1:54324` where the links appear. Production needs a real email sender
configured before launch; the built-in sender is rate-limited and only for development.

## 3. Run and check

```powershell
pnpm --filter @leadclaw/web dev              # http://localhost:3000
pnpm --filter @leadclaw/web typecheck
pnpm --filter @leadclaw/web build            # also type-checks the whole app
pnpm --filter @leadclaw/web test:e2e         # browser tests for signed-out behaviour
```

The end-to-end tests need no Supabase account. They check the redirects and the sign-in
form. The signed-in screens need a real session, so they are covered by the database tests
and by manual checks until a browser suite with a seeded account is added.
