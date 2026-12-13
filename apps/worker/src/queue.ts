import type { Logger } from "@leadclaw/observability";
import { PgBoss } from "pg-boss";

/**
 * Start the pg-boss queue on a DIRECT or session-mode Postgres connection.
 * Transaction-mode poolers are likely unsuitable (see spike S-3).
 * Job handlers and cron schedules are registered here as features are built.
 * The `pgboss` schema must never be exposed through Supabase's REST layer.
 */
export async function startBoss(connectionString: string, logger: Logger): Promise<PgBoss> {
  const boss = new PgBoss(connectionString);
  boss.on("error", (err: Error) => logger.error({ err }, "pg-boss error"));
  await boss.start();
  return boss;
}
