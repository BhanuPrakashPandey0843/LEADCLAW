import { parseEnv, workerEnvSchema } from "@leadclaw/core";
import { createLogger } from "@leadclaw/observability";
import type PgBoss from "pg-boss";
import { startBoss } from "./queue";

async function main(): Promise<void> {
  const logger = createLogger({ service: "worker", level: process.env.LOG_LEVEL ?? "info" });

  let env;
  try {
    env = parseEnv(workerEnvSchema);
  } catch (error) {
    logger.error({ err: error }, "worker configuration invalid; set DATABASE_DIRECT_URL in .env");
    process.exitCode = 1;
    return;
  }

  const boss: PgBoss = await startBoss(env.DATABASE_DIRECT_URL, logger);
  logger.info({ senderMode: env.SENDER_MODE }, "worker started; no jobs registered yet");

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, "shutting down");
    await boss.stop({ graceful: true });
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

void main();
