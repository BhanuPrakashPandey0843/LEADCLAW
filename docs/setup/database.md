# Database tests

The database rules are tested against a real PostgreSQL server, using the migrations in
`supabase/migrations`. The tests check who can see and change what, and that the database
refuses rule violations even when application code is wrong.

## Run them

The tests need an admin connection (a superuser) so they can create a throwaway database
for each test file. They never touch your real project database.

**Option A: the local Supabase stack (recommended, matches production)**

```powershell
supabase start
$env:TEST_DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:54322/postgres"
pnpm --filter @leadclaw/db test
```

**Option B: any local PostgreSQL 16 or 17 server with a superuser**

```powershell
$env:TEST_DATABASE_URL = "postgresql://postgres:<password>@localhost:5432/postgres"
pnpm --filter @leadclaw/db test
```

Without `TEST_DATABASE_URL` the suites are skipped, so CI must always set it. A skipped
suite is not a passing suite.

## What the tests cover

- `tests/tenant-isolation.test.ts`: every table has row level security, a signed-in user
  sees and changes only their own tenant, members cannot forge approvals or audit entries,
  encrypted source tokens are hidden from the browser role, and the anonymous role has no
  access.
- `tests/data-integrity.test.ts`: composite foreign keys block cross-tenant links, raw post
  provenance is immutable, lead status moves follow the core state machine, outreach cannot
  skip approval or send twice, scores stay bounded, and the audit trail is append-only.

## Notes

- `tests/support/database.ts` supplies the Supabase pieces the migrations rely on (the
  `anon`, `authenticated` and `service_role` roles and `auth.uid()`). It exists only in
  tests. Production uses the real Supabase versions.
- If a migration changes a rule, the tests that cover it must change in the same commit.
  Never edit an applied migration; add a new one.
