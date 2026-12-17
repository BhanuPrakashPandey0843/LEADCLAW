import type { z } from "zod";

/** The string fields of a submitted HTML form. Files are not part of any LeadClaw form. */
export type FormFields = Readonly<Record<string, string | undefined>>;

export type FormResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly fieldErrors: Readonly<Record<string, string>> };

/**
 * Validates a parsed form value and reports the first message for each field. Keys use
 * dots for nested paths, such as "services.0.skill", so the UI can attach each message
 * to the right input.
 */
export function toFormResult<S extends z.ZodType>(schema: S, input: unknown): FormResult<z.output<S>> {
  const result = schema.safeParse(input);
  if (result.success) {
    return { ok: true, value: result.data };
  }
  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.map(String).join(".") || "form";
    fieldErrors[key] ??= issue.message;
  }
  return { ok: false, fieldErrors };
}
