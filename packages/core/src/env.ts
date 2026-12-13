import { z } from "zod";

/**
 * Parse environment variables against a Zod schema and fail loudly.
 * Each process validates only the variables it actually needs, so the web
 * app can start without worker or AI secrets.
 */
export function parseEnv<T extends z.ZodType>(
  schema: T,
  source: Record<string, string | undefined> = process.env,
): z.infer<T> {
  // Treat empty strings (as in a copied .env.example) as unset.
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== ""));
  const result = schema.safeParse(cleaned);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return result.data;
}

const base = {
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
};

/** Variables the web process needs. Nothing here is a secret. */
export const webEnvSchema = z.object({
  ...base,
  APP_BASE_URL: z.url().default("http://localhost:3000"),
});

/** Variables the worker needs to run jobs. */
export const workerEnvSchema = z.object({
  ...base,
  DATABASE_DIRECT_URL: z.string().min(1),
  SENDER_MODE: z.enum(["dry_run", "live"]).default("dry_run"),
});

export type WebEnv = z.infer<typeof webEnvSchema>;
export type WorkerEnv = z.infer<typeof workerEnvSchema>;
