import { z } from "zod";
import { toFormResult, type FormFields, type FormResult } from "./form";

/**
 * Saved search rules (README section 6). A search is what the discovery workers look
 * for: required phrases, exclusions, how old a post may be, and the score a lead must
 * reach before it is shown.
 */

export const MAX_PHRASES = 20;
export const MAX_SEARCH_AGE_HOURS = 720;
export const DEFAULT_SEARCH_AGE_HOURS = 72;
export const DEFAULT_MIN_SCORE = 60;

/** Keeps the first occurrence of each phrase, comparing case-insensitively. */
export function dedupePhrases(phrases: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of phrases) {
    const phrase = raw.trim();
    const key = phrase.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(phrase);
    }
  }
  return result;
}

const phrase = z
  .string()
  .trim()
  .min(2, "Each phrase needs at least 2 characters")
  .max(100, "Keep each phrase under 100 characters");

export const searchQueryInputSchema = z
  .object({
    name: z.string().trim().min(1, "Name this search").max(120, "Keep the name under 120 characters"),
    phrases: z
      .array(phrase)
      .min(1, "Add at least one phrase to look for")
      .max(MAX_PHRASES, `Use at most ${MAX_PHRASES} phrases`)
      .transform(dedupePhrases),
    excludePhrases: z
      .array(phrase)
      .max(MAX_PHRASES, `Use at most ${MAX_PHRASES} exclusions`)
      .transform(dedupePhrases),
    maxAgeHours: z
      .number({ error: "Enter the age limit as a number of hours" })
      .int("Use whole hours")
      .min(1, "The age limit must be at least 1 hour")
      .max(MAX_SEARCH_AGE_HOURS, "Searches look back at most 30 days"),
    minScore: z
      .number({ error: "Enter the minimum score as a number" })
      .int("Use whole numbers")
      .min(0, "The minimum score cannot be below 0")
      .max(100, "The minimum score cannot be above 100"),
    language: z
      .string()
      .trim()
      .regex(/^[a-z]{2}(-[A-Za-z]{2,4})?$/, "Use a language code such as en"),
    enabled: z.boolean(),
  })
  .superRefine((value, ctx) => {
    const required = new Set(value.phrases.map((item) => item.toLowerCase()));
    value.excludePhrases.forEach((item, index) => {
      if (required.has(item.toLowerCase())) {
        ctx.addIssue({
          code: "custom",
          path: ["excludePhrases", index],
          message: `"${item}" is also a required phrase`,
        });
      }
    });
  });

export type SearchQueryInput = z.output<typeof searchQueryInputSchema>;

function clean(value: string | undefined): string {
  return (value ?? "").trim();
}

function linesOf(value: string | undefined): string[] {
  return clean(value)
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/** Reads the search form. A missing number uses its default; an unreadable one is reported. */
export function searchQueryFromForm(fields: FormFields): FormResult<SearchQueryInput> {
  const age = clean(fields.maxAgeHours);
  const score = clean(fields.minScore);
  return toFormResult(searchQueryInputSchema, {
    name: clean(fields.name),
    phrases: linesOf(fields.phrases),
    excludePhrases: linesOf(fields.excludePhrases),
    maxAgeHours: age === "" ? DEFAULT_SEARCH_AGE_HOURS : Number(age),
    minScore: score === "" ? DEFAULT_MIN_SCORE : Number(score),
    language: clean(fields.language) || "en",
    enabled: fields.enabled === "on",
  });
}
