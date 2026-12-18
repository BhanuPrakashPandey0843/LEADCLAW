/** Splits a post link into the part people recognise (the site) and the part that finds the post. */
export function describeLink(url: string): { readonly host: string; readonly path: string } {
  try {
    const parsed = new URL(url);
    const path = `${parsed.pathname}${parsed.search}`;
    return { host: parsed.host, path: path.length > 90 ? `${path.slice(0, 89)}…` : path };
  } catch {
    return { host: url, path: "" };
  }
}

/**
 * A single-line excerpt of a post for lists. Whitespace is collapsed, and long text is cut at a
 * word boundary where one is near the end.
 */
export function previewOf(content: string | null | undefined, max = 240): string {
  const flat = (content ?? "").replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}
