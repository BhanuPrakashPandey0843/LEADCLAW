import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";

/**
 * Test harness. Each test file gets a throwaway PostgreSQL database that receives the
 * real migrations from supabase/migrations, in filename order. A small shim supplies
 * what Supabase normally provides (the anon, authenticated and service_role roles,
 * the auth schema and auth.uid()), so the production migrations run unchanged.
 */

const MIGRATIONS_DIR = fileURLToPath(new URL("../../../../supabase/migrations", import.meta.url));

/** Arbitrary but fixed key for the advisory lock that serialises role creation. */
const ROLE_LOCK_KEY = 728_001;

const SUPABASE_ROLES_SQL = `
  do $$
  begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then
      create role anon nologin;
    end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then
      create role authenticated nologin;
    end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then
      create role service_role nologin bypassrls;
    end if;
  end
  $$;
`;

const SUPABASE_SHIM_SQL = `
  create schema if not exists auth;
  create table auth.users (id uuid primary key, email text);
  create or replace function auth.uid() returns uuid
    language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated, service_role;
`;

export type Role = "anon" | "authenticated" | "service_role";

export interface TestDatabase {
  /** Superuser connection to the test database. Bypasses RLS: use asRole() to test access. */
  readonly client: Client;
  readonly name: string;
  close(): Promise<void>;
}

const quoteIdentifier = (identifier: string): string => `"${identifier.replaceAll('"', '""')}"`;

function withDatabase(url: string, database: string): string {
  const target = new URL(url);
  target.pathname = `/${database}`;
  return target.toString();
}

async function migrationFiles(): Promise<string[]> {
  return (await readdir(MIGRATIONS_DIR)).filter((file) => file.endsWith(".sql")).sort();
}

export async function createTestDatabase(adminUrl: string): Promise<TestDatabase> {
  const server = new Client({ connectionString: adminUrl });
  await server.connect();
  const name = `leadclaw_test_${randomUUID().replaceAll("-", "")}`;

  const dropDatabase = async (): Promise<void> => {
    await server.query(`drop database if exists ${quoteIdentifier(name)} with (force)`);
  };

  try {
    // Roles are cluster-wide. The lock stops parallel test files racing to create them.
    await server.query("select pg_advisory_lock($1)", [ROLE_LOCK_KEY]);
    try {
      await server.query(SUPABASE_ROLES_SQL);
    } finally {
      await server.query("select pg_advisory_unlock($1)", [ROLE_LOCK_KEY]);
    }
    await server.query(`create database ${quoteIdentifier(name)}`);
  } catch (error) {
    await server.end();
    throw error;
  }

  const client = new Client({ connectionString: withDatabase(adminUrl, name) });
  const close = async (): Promise<void> => {
    await client.end();
    await dropDatabase();
    await server.end();
  };

  try {
    await client.connect();
    await client.query(SUPABASE_SHIM_SQL);
    for (const file of await migrationFiles()) {
      const sql = await readFile(join(MIGRATIONS_DIR, file), "utf8");
      try {
        await client.query(sql);
      } catch (error) {
        throw new Error(`Migration ${file} failed: ${(error as Error).message}`, { cause: error });
      }
    }
  } catch (error) {
    await close();
    throw error;
  }

  return { client, name, close };
}

/**
 * Runs `work` as a browser or worker role, then rolls back. `userId` becomes auth.uid()
 * for the duration of the block. Rolling back keeps every test isolated.
 */
export async function asRole<T>(
  client: Client,
  role: Role,
  userId: string | null,
  work: () => Promise<T>,
): Promise<T> {
  await client.query("begin");
  try {
    await client.query(`set local role ${role}`);
    await client.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? ""]);
    return await work();
  } finally {
    await client.query("rollback");
  }
}

/** Runs `work` as the database owner, then rolls back. For checks on constraints and triggers. */
export async function rolledBack<T>(client: Client, work: () => Promise<T>): Promise<T> {
  await client.query("begin");
  try {
    return await work();
  } finally {
    await client.query("rollback");
  }
}
