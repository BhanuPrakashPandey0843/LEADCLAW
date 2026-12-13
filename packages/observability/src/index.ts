import { pino, type Logger } from "pino";

export type { Logger };

export interface LoggerOptions {
  /** Process name, e.g. "web" or "worker". Added to every line. */
  service: string;
  level?: string;
}

/**
 * Structured JSON logger. Correlation fields (tenant_id, lead_id, job_id,
 * connector, request_id) are added with `logger.child({...})`.
 * Secrets and tokens must never be passed to the logger; the redact list is a
 * backstop, not a license.
 */
export function createLogger({ service, level = "info" }: LoggerOptions): Logger {
  return pino({
    level,
    base: { service },
    redact: {
      paths: [
        "*.password",
        "*.token",
        "*.apiKey",
        "*.authorization",
        "headers.authorization",
        "headers.cookie",
      ],
      censor: "[redacted]",
    },
    timestamp: pino.stdTimeFunctions.isoTime,
  });
}
