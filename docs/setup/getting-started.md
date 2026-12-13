# Getting started

Repository root is the folder containing this `docs/` directory.

## Prerequisites

- Node.js 22.12 or newer (`nvm use` reads `.nvmrc`)
- pnpm 10 or newer (`corepack enable`, then `corepack use pnpm@latest` to pin it in `package.json`)
- Git
- Docker Desktop and the Supabase CLI (only for the local database; not needed to start the web app)

## Install and run

```bash
pnpm install
cp .env.example .env        # Windows: copy .env.example .env  (optional for the web app)

pnpm dev                    # web app at http://localhost:3000
pnpm worker:dev             # worker; needs DATABASE_DIRECT_URL in .env and a Postgres to connect to
```

## Quality checks

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm format:check
pnpm test:e2e               # Playwright; first run: pnpm --filter @leadclaw/web exec playwright install chromium
pnpm validate               # typecheck + lint + test + build
```

## Environment

All variable names are in `.env.example`. Each process validates only what it needs and refuses to
start on invalid values. The web app needs no secrets to start. The worker needs `DATABASE_DIRECT_URL`.
`ANTHROPIC_API_KEY` is only read when AI code is actually called; no paid API call happens at startup.

## Verification status

This scaffold was written without the ability to run commands. Until you have run the checks above
and fixed anything that fails, treat none of it as verified. In particular:

- Dependency version ranges were chosen without registry access. Adjust any that fail to resolve.
- The Tailwind-through-Turbopack loader in `apps/web/next.config.ts` was inherited, not tested.
  If `pnpm build` fails on CSS, switch to `@tailwindcss/postcss` with a `postcss.config.mjs`.
- `cacheComponents` is enabled (inherited). Reading cookies or auth state later needs `<Suspense>`.
- pg-boss against a real Postgres, Supabase, and every external integration are unverified.
