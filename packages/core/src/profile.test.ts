import { describe, expect, it } from "vitest";
import {
  citableFacts,
  isHttpsUrl,
  normalizeCountries,
  profileFromForm,
  sendReadiness,
  toProfileRpcPayload,
  toServicesRpcPayload,
  type FormFields,
  type ProfileInput,
} from "./index";

const COMPLETE_FORM: FormFields = {
  headline: "Full-stack developer for product teams",
  availability: "Part-time, 20 hours a week",
  minBudgetAmount: "500",
  minBudgetCurrency: "usd",
  countries: "in, US, IN",
  tone: "Direct and friendly",
  signature: "Asha, LeadClaw",
  optOutFooter: "Reply STOP to opt out of future messages.",
  postalAddress: "12 Example Road, Kolkata 700001",
  services: JSON.stringify([
    { category: "Web", skill: "Next.js", level: "expert", portfolioUrl: "https://example.com/work", outcomeText: "" },
    { category: "Commerce", skill: "Shopify", level: "", portfolioUrl: "", outcomeText: "" },
  ]),
};

function readyProfile(overrides: Partial<ProfileInput> = {}): ProfileInput {
  const result = profileFromForm(COMPLETE_FORM);
  if (!result.ok) throw new Error("fixture must be valid");
  return { ...result.value, ...overrides };
}

describe("profileFromForm", () => {
  it("reads a complete form, normalizing currency, countries and blank links", () => {
    const result = profileFromForm(COMPLETE_FORM);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.minBudgetCurrency).toBe("USD");
    expect(result.value.countries).toEqual(["IN", "US"]);
    expect(result.value.minBudgetAmount).toBe(500);
    expect(result.value.services[1]).toMatchObject({ skill: "Shopify", level: null, portfolioUrl: null });
  });

  it("treats a blank budget as no budget set", () => {
    const result = profileFromForm({ ...COMPLETE_FORM, minBudgetAmount: "  " });
    expect(result.ok && result.value.minBudgetAmount).toBe(null);
  });

  it("reports a budget that is not a number against that field", () => {
    const result = profileFromForm({ ...COMPLETE_FORM, minBudgetAmount: "lots" });
    expect(result).toMatchObject({ ok: false, fieldErrors: { minBudgetAmount: "Enter the budget as a number" } });
  });

  it("rejects a portfolio link that is not https", () => {
    const services = JSON.stringify([{ category: "Web", skill: "React", level: null, portfolioUrl: "http://example.com", outcomeText: "" }]);
    const result = profileFromForm({ ...COMPLETE_FORM, services });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors["services.0.portfolioUrl"]).toBe("Use a full https:// link");
  });

  it("rejects the same skill listed twice, ignoring case", () => {
    const services = JSON.stringify([
      { category: "Web", skill: "React", level: null, portfolioUrl: "", outcomeText: "" },
      { category: "Web", skill: "react", level: null, portfolioUrl: "", outcomeText: "" },
    ]);
    const result = profileFromForm({ ...COMPLETE_FORM, services });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors["services.1.skill"]).toBe('"react" is listed more than once');
  });

  it("rejects a services list it cannot read, with a message for the whole list", () => {
    const result = profileFromForm({ ...COMPLETE_FORM, services: "{not json" });
    expect(result).toMatchObject({ ok: false, fieldErrors: { services: expect.stringContaining("could not be read") } });
  });

  it("treats an empty services list as having no services yet", () => {
    const result = profileFromForm({ ...COMPLETE_FORM, services: "" });
    expect(result.ok && result.value.services).toEqual([]);
  });

  it("rejects a currency code that is not three letters", () => {
    const result = profileFromForm({ ...COMPLETE_FORM, minBudgetCurrency: "DOLLARS" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors.minBudgetCurrency).toBe("Use a three-letter currency code such as USD");
  });
});

describe("country codes", () => {
  it("uppercases and removes repeats, keeping the first occurrence", () => {
    expect(normalizeCountries(["in", "US", " IN ", "gb"])).toEqual(["IN", "US", "GB"]);
  });
});

describe("send readiness", () => {
  it("lists every blocker, in dashboard order, for an empty profile", () => {
    const readiness = sendReadiness({ headline: "", services: [], postalAddress: "", optOutFooter: "" });
    expect(readiness).toEqual({
      ready: false,
      missing: ["headline", "services", "postalAddress", "optOutFooter"],
    });
  });

  it("is ready once a headline, a service, a postal address and an opt-out line are in place", () => {
    expect(sendReadiness(readyProfile())).toEqual({ ready: true, missing: [] });
  });

  it("flags a postal address that is too short to be real", () => {
    expect(sendReadiness(readyProfile({ postalAddress: "Kolkata" })).missing).toEqual(["postalAddress"]);
  });
});

describe("citable facts", () => {
  it("keeps only the facts the user has confirmed", () => {
    const facts = [
      { id: "a", confirmedAt: "2026-12-01T10:00:00Z" },
      { id: "b", confirmedAt: null },
    ];
    expect(citableFacts(facts).map((fact) => fact.id)).toEqual(["a"]);
  });
});

describe("database payloads", () => {
  it("sends exactly the profile keys the save function reads", () => {
    const keys = Object.keys(toProfileRpcPayload(readyProfile())).sort();
    expect(keys).toEqual([
      "availability",
      "countries",
      "headline",
      "minBudgetAmount",
      "minBudgetCurrency",
      "optOutFooter",
      "postalAddress",
      "signature",
      "tone",
    ]);
  });

  it("sends each service with the keys the save function reads", () => {
    const [first] = toServicesRpcPayload(readyProfile().services);
    expect(Object.keys(first ?? {}).sort()).toEqual(["category", "level", "outcomeText", "portfolioUrl", "skill"]);
  });
});

describe("isHttpsUrl", () => {
  it("accepts only https links", () => {
    expect(isHttpsUrl("https://example.com")).toBe(true);
    expect(isHttpsUrl("http://example.com")).toBe(false);
    expect(isHttpsUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpsUrl("not a url")).toBe(false);
  });
});
