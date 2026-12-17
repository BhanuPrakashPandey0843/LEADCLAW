import type { FormFields } from "@leadclaw/core";

/**
 * Reads the text fields of a submitted form. Server Actions receive FormData; the core
 * validators take a plain record of strings.
 */
export function fieldsOf(formData: FormData): FormFields {
  const fields: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") {
      fields[key] = value;
    }
  }
  return fields;
}
