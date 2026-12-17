import { z } from "zod";
import { toFormResult, type FormFields, type FormResult } from "./form";

/**
 * Freelancer profile rules (docs/architecture/06, section 4). The profile is the only
 * source of claims the AI may make about the user, so every field is validated here,
 * once. The web app and the database function both receive the same normalized shape.
 */

export const SERVICE_LEVELS = ["beginner", "intermediate", "advanced", "expert"] as const;
export type ServiceLevel = (typeof SERVICE_LEVELS)[number];

export const MAX_SERVICES = 30;
export const MAX_COUNTRIES = 20;

/** Minimum lengths for what outreach needs before it may send (README section 9). */
const MIN_HEADLINE_LENGTH = 3;
const MIN_POSTAL_ADDRESS_LENGTH = 10;
const MIN_OPT_OUT_LENGTH = 10;

export function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

/** Uppercases and removes repeats, keeping the first occurrence of each code. */
export function normalizeCountries(codes: readonly string[]): string[] {
  return [...new Set(codes.map((code) => code.trim().toUpperCase()))];
}

const optionalHttpsLink = z
  .string()
  .trim()
  .max(2048, "Keep the link under 2048 characters")
  .refine((value) => value === "" || isHttpsUrl(value), "Use a full https:// link")
  .transform((value) => (value === "" ? null : value));

function requireUniqueSkills(
  services: readonly { readonly skill: string }[],
  ctx: z.core.$RefinementCtx,
): void {
  const seen = new Set<string>();
  services.forEach((service, index) => {
    const key = service.skill.toLowerCase();
    if (seen.has(key)) {
      ctx.addIssue({
        code: "custom",
        path: [index, "skill"],
        message: `"${service.skill}" is listed more than once`,
      });
    }
    seen.add(key);
  });
}

export const serviceSchema = z.object({
  category: z
    .string()
    .trim()
    .min(1, "Choose a category")
    .max(80, "Keep the category under 80 characters"),
  skill: z.string().trim().min(1, "Name the skill").max(80, "Keep the skill under 80 characters"),
  level: z.enum(SERVICE_LEVELS, { error: "Choose a level" }).nullable(),
  portfolioUrl: optionalHttpsLink,
  outcomeText: z.string().trim().max(1000, "Keep the outcome under 1000 characters"),
});

export const profileInputSchema = z.object({
  headline: z.string().trim().max(120, "Keep the headline under 120 characters"),
  availability: z.string().trim().max(200, "Keep availability under 200 characters"),
  minBudgetAmount: z
    .number({ error: "Enter the budget as a number" })
    .min(0, "The budget cannot be negative")
    .max(10_000_000, "That budget is too high")
    .nullable(),
  minBudgetCurrency: z
    .string()
    .trim()
    .regex(/^[A-Z]{3}$/, "Use a three-letter currency code such as USD"),
  countries: z
    .array(z.string().trim().regex(/^[A-Za-z]{2}$/, "Use two-letter country codes such as IN"), {
      error: "Countries must be a list",
    })
    .max(MAX_COUNTRIES, `Choose at most ${MAX_COUNTRIES} countries`)
    .transform(normalizeCountries),
  tone: z.string().trim().max(500, "Keep the tone under 500 characters"),
  signature: z.string().trim().max(1000, "Keep the signature under 1000 characters"),
  optOutFooter: z.string().trim().max(500, "Keep the opt-out line under 500 characters"),
  postalAddress: z.string().trim().max(500, "Keep the postal address under 500 characters"),
  services: z
    .array(serviceSchema)
    .max(MAX_SERVICES, `List at most ${MAX_SERVICES} services`)
    .superRefine(requireUniqueSkills),
});

export type ProfileServiceInput = z.output<typeof serviceSchema>;
export type ProfileInput = z.output<typeof profileInputSchema>;

/** Reads the form's string fields into a validated profile. Blank values mean "not set". */
export function profileFromForm(fields: FormFields): FormResult<ProfileInput> {
  const services = readServicesJson(fields.services);
  if (services === null) {
    return {
      ok: false,
      fieldErrors: { services: "The services list could not be read. Reload the page and try again." },
    };
  }

  const budget = clean(fields.minBudgetAmount);
  return toFormResult(profileInputSchema, {
    headline: clean(fields.headline),
    availability: clean(fields.availability),
    minBudgetAmount: budget === "" ? null : Number(budget),
    minBudgetCurrency: (clean(fields.minBudgetCurrency) || "USD").toUpperCase(),
    countries: clean(fields.countries)
      .split(",")
      .map((code) => code.trim())
      .filter((code) => code.length > 0),
    tone: clean(fields.tone),
    signature: clean(fields.signature),
    optOutFooter: clean(fields.optOutFooter),
    postalAddress: clean(fields.postalAddress),
    services,
  });
}

function clean(value: string | undefined): string {
  return (value ?? "").trim();
}

/** Returns the service rows, or null when the submitted JSON is unreadable. */
function readServicesJson(json: string | undefined): unknown[] | null {
  if (json === undefined || json.trim() === "") return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed)) return null;
  return parsed.map((entry: unknown) => {
    if (typeof entry !== "object" || entry === null) return entry;
    const row = entry as Record<string, unknown>;
    return { ...row, level: row.level === "" || row.level === undefined ? null : row.level };
  });
}

/** Everything that blocks outreach from sending, in the order the dashboard lists them. */
export type ReadinessItem = "headline" | "services" | "postalAddress" | "optOutFooter";

export interface SendReadiness {
  readonly ready: boolean;
  readonly missing: readonly ReadinessItem[];
}

export function sendReadiness(
  profile: Pick<ProfileInput, "headline" | "services" | "postalAddress" | "optOutFooter">,
): SendReadiness {
  const missing: ReadinessItem[] = [];
  if (profile.headline.length < MIN_HEADLINE_LENGTH) missing.push("headline");
  if (profile.services.length === 0) missing.push("services");
  if (profile.postalAddress.length < MIN_POSTAL_ADDRESS_LENGTH) missing.push("postalAddress");
  if (profile.optOutFooter.length < MIN_OPT_OUT_LENGTH) missing.push("optOutFooter");
  return { ready: missing.length === 0, missing };
}

export interface ConfirmableFact {
  readonly confirmedAt: string | null;
}

/** The AI may cite only facts the user has confirmed. Unconfirmed facts are never citable. */
export function citableFacts<T extends ConfirmableFact>(facts: readonly T[]): T[] {
  return facts.filter((fact) => fact.confirmedAt !== null);
}

/** The payload the save_profile_version database function expects. Keys must match its SQL. */
export interface ProfileRpcPayload {
  headline: string;
  availability: string;
  minBudgetAmount: number | null;
  minBudgetCurrency: string;
  countries: string[];
  tone: string;
  signature: string;
  optOutFooter: string;
  postalAddress: string;
}

export interface ServiceRpcPayload {
  category: string;
  skill: string;
  level: ServiceLevel | null;
  portfolioUrl: string | null;
  outcomeText: string;
}

export function toProfileRpcPayload(input: ProfileInput): ProfileRpcPayload {
  return {
    headline: input.headline,
    availability: input.availability,
    minBudgetAmount: input.minBudgetAmount,
    minBudgetCurrency: input.minBudgetCurrency,
    countries: input.countries,
    tone: input.tone,
    signature: input.signature,
    optOutFooter: input.optOutFooter,
    postalAddress: input.postalAddress,
  };
}

export function toServicesRpcPayload(services: readonly ProfileServiceInput[]): ServiceRpcPayload[] {
  return services.map((service) => ({
    category: service.category,
    skill: service.skill,
    level: service.level,
    portfolioUrl: service.portfolioUrl,
    outcomeText: service.outcomeText,
  }));
}
