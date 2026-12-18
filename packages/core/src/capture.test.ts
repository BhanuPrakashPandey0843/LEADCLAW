import { describe, expect, it } from "vitest";
import {
  canonicalizePostUrl,
  captureFromForm,
  normalizePostText,
  textGroupKey,
  type FormFields,
} from "./index";

const VALID: FormFields = {
  sourceUrl: "https://example.com/jobs/build-site",
  content: "We need a freelance developer to build a marketing website this month.",
  authorHandle: "  @founder ",
};

describe("canonicalizePostUrl", () => {
  it("removes the fragment and tracking parameters, and fixes parameter order", () => {
    expect(canonicalizePostUrl("https://Example.com/Jobs/Build-Site/?utm_source=x&b=2&a=1#top")).toBe(
      "https://example.com/Jobs/Build-Site?a=1&b=2",
    );
  });

  it("treats a link with tracking as the same post as the link without it", () => {
    expect(canonicalizePostUrl("https://example.com/post?fbclid=abc")).toBe(
      canonicalizePostUrl("https://example.com/post"),
    );
  });

  it("keeps the root path", () => {
    expect(canonicalizePostUrl("https://example.com/")).toBe("https://example.com/");
  });

  it.each([
    ["javascript:alert(1)", "script link"],
    ["ftp://example.com/post", "non-web protocol"],
    ["https://user:secret@example.com/post", "credentials in the link"],
    ["not a link", "not a URL"],
    ["   ", "blank"],
  ])("refuses %s (%s)", (value) => {
    expect(canonicalizePostUrl(value)).toBeNull();
  });

  it("refuses a link longer than the stored limit", () => {
    expect(canonicalizePostUrl(`https://example.com/${"a".repeat(2100)}`)).toBeNull();
  });
});

describe("normalizePostText", () => {
  it("treats capitals, spacing and Unicode form as the same text", () => {
    expect(normalizePostText("  Need a   DEV\n\tnow ")).toBe(normalizePostText("need a dev now"));
  });
});

describe("textGroupKey", () => {
  it("prefixes the hash so a text key cannot collide with another kind of key", () => {
    expect(textGroupKey("abc")).toBe("text:abc");
  });
});

describe("captureFromForm", () => {
  it("reads a complete capture, trimming the author and keeping the text", () => {
    const result = captureFromForm(VALID);
    expect(result).toEqual({
      ok: true,
      value: {
        sourceUrl: "https://example.com/jobs/build-site",
        content: VALID.content,
        authorHandle: "@founder",
      },
    });
  });

  it("stores the canonical link, so a pasted link with tracking matches the clean one", () => {
    const result = captureFromForm({
      ...VALID,
      sourceUrl: "https://example.com/jobs/build-site?utm_medium=social#comments",
    });
    expect(result.ok && result.value.sourceUrl).toBe("https://example.com/jobs/build-site");
  });

  it("requires a link", () => {
    const result = captureFromForm({ ...VALID, sourceUrl: "" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors.sourceUrl).toBe("Paste the link to the post");
  });

  it("refuses a link that is not a web address", () => {
    const result = captureFromForm({ ...VALID, sourceUrl: "javascript:alert(1)" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors.sourceUrl).toBe("Use a full link that starts with http:// or https://");
  });

  it("requires enough text to recognise the post", () => {
    const result = captureFromForm({ ...VALID, content: "too short" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors.content).toBe("Paste the post text. It needs at least 20 characters");
  });

  it("refuses text beyond the stored limit", () => {
    const result = captureFromForm({ ...VALID, content: "x".repeat(20001) });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors.content).toBe("Keep the post under 20000 characters");
  });

  it("leaves the author out when the field is blank", () => {
    const result = captureFromForm({ ...VALID, authorHandle: "   " });
    expect(result.ok && result.value.authorHandle).toBeUndefined();
  });
});
