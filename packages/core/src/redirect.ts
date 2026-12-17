/**
 * Returns `value` only when it is a path on this site. Anything that could send the
 * user to another origin (absolute URLs, protocol-relative paths, backslash tricks,
 * control characters) falls back to a safe default. Used after sign-in, so a crafted
 * link cannot bounce a user to a phishing page.
 */
export function safeInternalPath(value: string | null | undefined, fallback = "/dashboard"): string {
  if (value === null || value === undefined) return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  if (value.includes("\\") || /[\u0000-\u001f\u007f]/.test(value)) return fallback;
  return value;
}
