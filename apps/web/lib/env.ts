import { z } from "zod";

const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url({ error: "NEXT_PUBLIC_SUPABASE_URL must be a full URL" }),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1, "NEXT_PUBLIC_SUPABASE_ANON_KEY is missing"),
  APP_BASE_URL: z.url({ error: "APP_BASE_URL must be a full URL, such as http://localhost:3000" }),
});

export type WebEnv = z.infer<typeof envSchema>;

let cached: WebEnv | undefined;

/**
 * Validated once per process. A missing or malformed variable stops the request with a
 * message that names the variable, instead of failing later with a vague error.
 */
export function getEnv(): WebEnv {
  cached ??= envSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    APP_BASE_URL: process.env.APP_BASE_URL,
  });
  return cached;
}
