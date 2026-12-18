# Owner setup checklist

Steps that need you (a Supabase dashboard, your terminal, or a decision). Tick them off as you go.
Code changes are logged in `docs/frontend/BUILD-LOG.md`.

| # | Step | Status |
|---|------|--------|
| 1 | Supabase CLI logged in and project linked (`supabase link --project-ref lfgunedhnzpvxmvypaxp`) | Done |
| 2 | Seven migrations applied to the hosted project (`supabase db push --remote`) | Done |
| 3 | `apps/web/.env.local` holds the hosted URL and publishable key | Done |
| 4 | Sign-in email template pasted into Magic Link and Confirm Signup, containing `{{ .Token }}` | To do |
| 5 | Auth URL configuration: Site URL `http://localhost:3000`, redirect `http://localhost:3000/auth/callback` | To do |
| 6 | Email sign-up allowed, code length 6 | To do |
| 7 | Chromium installed for browser tests (`pnpm --filter @leadclaw/web exec playwright install chromium`) | To do |
| 8 | Checks run: core tests, typecheck, lint, build, browser tests | To do |
| 9 | Manual flow tested: sign up with a code, sign in with the link, capture a post, capture it again | To do |
| 10 | Local database tests (`pnpm --filter @leadclaw/db test`), needs Docker Desktop and `supabase start` | Optional now |

## Notes

- **Do not run `supabase init`.** The project already has `supabase/config.toml`. Init would overwrite it.
- **Never share the `service_role` key.** The publishable key is safe in the browser. The database password belongs in a password manager, not in files or chat.
- **Built-in email is rate limited.** Supabase's default sender allows only a few emails an hour. If you hit the limit while testing, wait, or set up custom SMTP later.
- **Dashboard labels move.** Look for Authentication → Email Templates (sometimes shown as Emails), Authentication → URL Configuration, and Authentication → Sign In / Providers.
- **The worker needs a different database connection** (`DATABASE_DIRECT_URL`). That is set up in a later step, not now.
