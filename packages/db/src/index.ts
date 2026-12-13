import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export { schema };

export interface DbHandle {
  db: ReturnType<typeof createDrizzle>;
  pool: Pool;
  close(): Promise<void>;
}

function createDrizzle(pool: Pool) {
  return drizzle(pool, { schema });
}

/**
 * Create a database handle. Connecting is lazy: no connection is opened until
 * the first query. Callers pass the connection string explicitly; this package
 * never reads the environment.
 *
 * Tenant scoping rule: every repository added to this package must require a
 * tenant argument. Raw SQL is allowed only inside this package.
 */
export function createDb(connectionString: string): DbHandle {
  const pool = new Pool({ connectionString });
  return {
    db: createDrizzle(pool),
    pool,
    close: () => pool.end(),
  };
}
