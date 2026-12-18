import { z } from "zod";
import { toFormResult, type FormFields, type FormResult } from "./form";

/**
 * Manual capture (README section 9). A member pastes the link and text of a post they found.
 * The link is the provenance, so it is canonicalized before anything is stored. Pasting the same
 * post twice then produces the same stored link, and the database can recognise the repeat.
 */

export const CAPTURE_TEXT_MIN = 20;
export const CAPTURE_TEXT_MAX = 20000;
export const CAPTURE_LINK_MAX = 2048;
export const CAPTURE_AUTHOR_MAX = 200;

/** Query parameters that only record where a click came from. They never change which post a link points to. */
const TRACKING_PARAM = /^(utm_[a-z0-9_]+|fbclid|gclid|mc_cid|mc_eid|igshid|ref|ref_src)$/i;

/**
 * Returns the canonical form of a post link, or null when it is not a plain web link.
 * Canonical means: no fragment, no tracking parameters, parameters in a fixed order, and no
 * trailing slash on a path. A link with a username or password is refused, so credentials
 * never reach storage.
 */
export function canonicalizePostUrl(input: string): string | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username !== "" || url.password !== "") return null;

  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    if (TRACKING_PARAM.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  if (url.pathname.length > 1) {
    url.pathname = url.pathname.replace(/\/+$/, "");
  }

  const canonical = url.toString();
  return canonical.length <= CAPTURE_LINK_MAX ? canonical : null;
}

/**
 * The comparison form of a post's text. Two copies that differ only in capitals, spacing or
 * Unicode form count as the same post. The stored text itself is never changed.
 */
export function normalizePostText(text: string): string {
  return text.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
}

/** The lead group key for a post's text. Leads that share a key are the same lead. */
export function textGroupKey(textHash: string): string {
  return `text:${textHash}`;
}

const captureSchema = z.object({
  sourceUrl: z
    .string()
    .trim()
    .min(1, "Paste the link to the post")
    .max(CAPTURE_LINK_MAX, `Keep the link under ${CAPTURE_LINK_MAX} characters`)
    .refine((value) => canonicalizePostUrl(value) !== null, "Use a full link that starts with http:// or https://"),
  content: z
    .string()
    .trim()
    .refine((value) => [...value].length >= CAPTURE_TEXT_MIN, `Paste the post text. It needs at least ${CAPTURE_TEXT_MIN} characters`)
    .refine((value) => [...value].length <= CAPTURE_TEXT_MAX, `Keep the post under ${CAPTURE_TEXT_MAX} characters`),
  authorHandle: z
    .string()
    .trim()
    .max(CAPTURE_AUTHOR_MAX, `Keep the author name under ${CAPTURE_AUTHOR_MAX} characters`)
    .optional(),
});

export interface CaptureInput {
  /** The canonical link, which is what gets stored and compared. */
  readonly sourceUrl: string;
  readonly content: string;
  readonly authorHandle?: string;
}

/**
 * Reads the capture form. Lengths are counted in characters, not UTF-16 units, so the limits
 * match the database check, which also counts characters.
 */
export function captureFromForm(fields: FormFields): FormResult<CaptureInput> {
  const author = (fields.authorHandle ?? "").trim();
  const parsed = toFormResult(captureSchema, {
    sourceUrl: fields.sourceUrl ?? "",
    content: fields.content ?? "",
    authorHandle: author === "" ? undefined : author,
  });
  if (!parsed.ok) return parsed;

  const { sourceUrl, content, authorHandle } = parsed.value;
  return {
    ok: true,
    value: {
      sourceUrl: canonicalizePostUrl(sourceUrl) ?? sourceUrl,
      content,
      ...(authorHandle === undefined ? {} : { authorHandle }),
    },
  };
}
