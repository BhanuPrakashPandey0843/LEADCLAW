import { defineConfig } from "drizzle-kit";

/**
 * Supabase CLI SQL migrations in /supabase/migrations are the source of truth.
 * Drizzle is used for typed queries and for introspection (`pnpm --filter
 * @leadclaw/db db:introspect`), not as a second migration system.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./introspected",
  dbCredentials: {
    url: process.env.DATABASE_DIRECT_URL ?? "",
  },
});
