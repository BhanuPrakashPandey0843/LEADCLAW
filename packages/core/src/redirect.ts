/**
 * Returns `value` only when it is a path on this site. Anything that could send the
 * user to another origin (absolute URLs, protocol-relative paths, backslash tricks,
 * control characters) falls back to a safe default. Used after sign-in, so a crafted
 * link cannot bounce a user to a phishing page.
 */
export function safeInternalPath(value: string | null | undefined, fallback = "/dashboard"): string {
  if (value === null || value === undefined) return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  if (value.includes("\\") || hasControlCharacter(value)) return fallback;
  return value;
}

/** True when the text holds a control character: code 0 to 31, or 127. */
function hasControlCharacter(text: string): boolean {
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}
