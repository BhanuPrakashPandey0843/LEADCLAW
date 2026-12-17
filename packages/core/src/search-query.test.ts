import { describe, expect, it } from "vitest";
import {
  dedupePhrases,
  safeInternalPath,
  searchQueryFromForm,
  type FormFields,
} from "./index";

const VALID_SEARCH: FormFields = {
  name: "Website builds",
  phrases: "need a website developer\nNEED A WEBSITE DEVELOPER\n  looking for a freelance react dev  ",
  excludePhrases: "full-time\nhiring full time",
  maxAgeHours: "48",
  minScore: "60",
  language: "en",
  enabled: "on",
};

describe("dedupePhrases", () => {
  it("keeps the first occurrence of each phrase, comparing case-insensitively", () => {
    expect(dedupePhrases(["React dev", "react DEV", "Next.js"])).toEqual(["React dev", "Next.js"]);
  });
});

describe("searchQueryFromForm", () => {
  it("reads a complete search, deduplicating phrases and trimming whitespace", () => {
    const result = searchQueryFromForm(VALID_SEARCH);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.phrases).toEqual(["need a website developer", "looking for a freelance react dev"]);
    expect(result.value).toMatchObject({ name: "Website builds", maxAgeHours: 48, minScore: 60, enabled: true });
  });

  it("uses sensible defaults when numbers are left blank", () => {
    const result = searchQueryFromForm({ ...VALID_SEARCH, maxAgeHours: "", minScore: "" });
    expect(result).toMatchObject({ ok: true, value: { maxAgeHours: 72, minScore: 60 } });
  });

  it("treats an unticked enabled box as a paused search", () => {
    const result = searchQueryFromForm({ ...VALID_SEARCH, enabled: undefined });
    expect(result.ok && result.value.enabled).toBe(false);
  });

  it("requires at least one phrase to look for", () => {
    const result = searchQueryFromForm({ ...VALID_SEARCH, phrases: "   \n  " });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors.phrases).toBe("Add at least one phrase to look for");
  });

  it("refuses an age limit beyond 30 days", () => {
    const result = searchQueryFromForm({ ...VALID_SEARCH, maxAgeHours: "721" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors.maxAgeHours).toBe("Searches look back at most 30 days");
  });

  it("refuses a fractional minimum score", () => {
    const result = searchQueryFromForm({ ...VALID_SEARCH, minScore: "60.5" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors.minScore).toBe("Use whole numbers");
  });

  it("refuses a number that cannot be read at all", () => {
    const result = searchQueryFromForm({ ...VALID_SEARCH, maxAgeHours: "two days" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors.maxAgeHours).toBe("Enter the age limit as a number of hours");
  });

  it("refuses a phrase that is both required and excluded", () => {
    const result = searchQueryFromForm({ ...VALID_SEARCH, excludePhrases: "Need A Website Developer" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors["excludePhrases.0"]).toBe('"Need A Website Developer" is also a required phrase');
  });
});

describe("safeInternalPath", () => {
  it("keeps ordinary paths on this site", () => {
    expect(safeInternalPath("/dashboard/profile")).toBe("/dashboard/profile");
  });

  it.each([
    ["https://evil.example", "absolute URL"],
    ["//evil.example", "protocol-relative URL"],
    ["/\\evil.example", "backslash trick"],
    ["dashboard", "not rooted at /"],
    ["/a\u0009b", "control character"],
    ["", "empty"],
  ])("falls back for %s (%s)", (value) => {
    expect(safeInternalPath(value)).toBe("/dashboard");
  });

  it("falls back when there is no value", () => {
    expect(safeInternalPath(null)).toBe("/dashboard");
    expect(safeInternalPath(undefined, "/home")).toBe("/home");
  });
});
