import type { ProfileInput, ServiceLevel } from "@leadclaw/core";
import type { ServerSupabase } from "@/lib/supabase/server";

/**
 * Reads the signed-in user's data through their own session. Every query is filtered by
 * row level security, so these loaders need no tenant argument and cannot reach another
 * tenant's rows.
 */

export type StoredProfile = ProfileInput & { readonly version: number };

export interface StoredSearch {
  readonly id: string;
  readonly name: string;
  readonly phrases: readonly string[];
  readonly excludePhrases: readonly string[];
  readonly maxAgeHours: number;
  readonly minScore: number;
  readonly language: string;
  readonly enabled: boolean;
}

interface ProfileRow {
  readonly id: string;
  readonly version: number;
  readonly headline: string;
  readonly availability: string;
  readonly min_budget_amount: string | number | null;
  readonly min_budget_currency: string;
  readonly countries: string[] | null;
  readonly tone: string;
  readonly signature: string;
  readonly opt_out_footer: string;
  readonly postal_address: string;
}

interface ServiceRow {
  readonly category: string;
  readonly skill: string;
  readonly level: ServiceLevel | null;
  readonly portfolio_url: string | null;
  readonly outcome_text: string;
}

interface SearchRow {
  readonly id: string;
  readonly name: string;
  readonly phrases: string[];
  readonly exclude_phrases: string[];
  readonly max_age_hours: number;
  readonly min_score: number;
  readonly language: string;
  readonly enabled: boolean;
}

export async function loadActiveProfile(supabase: ServerSupabase): Promise<StoredProfile | null> {
  const { data, error } = await supabase
    .from("user_profiles")
    .select(
      "id, version, headline, availability, min_budget_amount, min_budget_currency, countries, tone, signature, opt_out_footer, postal_address",
    )
    .eq("is_active", true)
    .maybeSingle<ProfileRow>();
  if (error) throw new Error("Could not load your profile.");
  if (!data) return null;

  const { data: serviceRows, error: serviceError } = await supabase
    .from("user_services")
    .select("category, skill, level, portfolio_url, outcome_text")
    .eq("profile_id", data.id)
    .order("created_at", { ascending: true });
  if (serviceError) throw new Error("Could not load your services.");

  const services = ((serviceRows ?? []) as ServiceRow[]).map((row) => ({
    category: row.category,
    skill: row.skill,
    level: row.level,
    portfolioUrl: row.portfolio_url,
    outcomeText: row.outcome_text,
  }));

  return {
    version: data.version,
    headline: data.headline,
    availability: data.availability,
    minBudgetAmount: data.min_budget_amount === null ? null : Number(data.min_budget_amount),
    minBudgetCurrency: data.min_budget_currency.trim(),
    countries: data.countries ?? [],
    tone: data.tone,
    signature: data.signature,
    optOutFooter: data.opt_out_footer,
    postalAddress: data.postal_address,
    services,
  };
}

export async function loadSearchQueries(supabase: ServerSupabase): Promise<StoredSearch[]> {
  const { data, error } = await supabase
    .from("search_queries")
    .select("id, name, phrases, exclude_phrases, max_age_hours, min_score, language, enabled")
    .order("created_at", { ascending: true });
  if (error) throw new Error("Could not load your searches.");

  return ((data ?? []) as SearchRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    phrases: row.phrases,
    excludePhrases: row.exclude_phrases,
    maxAgeHours: row.max_age_hours,
    minScore: row.min_score,
    language: row.language,
    enabled: row.enabled,
  }));
}
