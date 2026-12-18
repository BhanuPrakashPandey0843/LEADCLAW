import type { LeadStatus } from "@leadclaw/core";
import { previewOf } from "@/lib/format";
import { QUALIFIED_OR_LATER } from "@/lib/lead-labels";
import type { ServerSupabase } from "@/lib/supabase/server";

/**
 * Read-only loaders for captures and leads. Each query runs through the member's own session,
 * so row level security limits it to their workspace. The loaders add no tenant filter of their own.
 */

export interface CaptureRow {
  readonly id: string;
  readonly leadId: string | null;
  readonly sourceUrl: string;
  readonly preview: string;
  readonly authorHandle: string | null;
  readonly discoveredAt: string;
  readonly status: LeadStatus | null;
}

export interface LeadRow {
  readonly id: string;
  readonly status: LeadStatus;
  readonly classification: string;
  readonly aiStatus: string;
  readonly currentScore: number | null;
  readonly currentTier: string | null;
  readonly sourceUrl: string;
  readonly intentType: string | null;
  readonly engagementType: string;
  readonly serviceCategories: readonly string[];
  readonly requiredSkills: readonly string[];
  readonly discoveredAt: string;
  readonly updatedAt: string;
}

export interface LeadPost {
  readonly id: string;
  readonly sourceUrl: string;
  readonly content: string;
  readonly authorHandle: string | null;
  readonly discoveredAt: string;
}

export interface LeadEvent {
  readonly action: string;
  readonly at: string;
}

export interface LeadDetail {
  readonly lead: LeadRow;
  readonly posts: readonly LeadPost[];
  readonly events: readonly LeadEvent[];
}

interface PostDbRow {
  readonly id: string;
  readonly lead_id: string | null;
  readonly source_url: string;
  readonly content: string | null;
  readonly author_handle: string | null;
  readonly discovered_at: string;
}

interface LeadDbRow {
  readonly id: string;
  readonly status: LeadStatus;
  readonly classification: string;
  readonly ai_status: string;
  readonly current_score: number | null;
  readonly current_tier: string | null;
  readonly source_url: string;
  readonly intent_type: string | null;
  readonly engagement_type: string;
  readonly service_categories: string[] | null;
  readonly required_skills: string[] | null;
  readonly discovered_at: string;
  readonly updated_at: string;
}

const POST_COLUMNS = "id, lead_id, source_url, content, author_handle, discovered_at";
const LEAD_COLUMNS =
  "id, status, classification, ai_status, current_score, current_tier, source_url, intent_type, engagement_type, service_categories, required_skills, discovered_at, updated_at";

function toLead(row: LeadDbRow): LeadRow {
  return {
    id: row.id,
    status: row.status,
    classification: row.classification,
    aiStatus: row.ai_status,
    currentScore: row.current_score,
    currentTier: row.current_tier,
    sourceUrl: row.source_url,
    intentType: row.intent_type,
    engagementType: row.engagement_type,
    serviceCategories: row.service_categories ?? [],
    requiredSkills: row.required_skills ?? [],
    discoveredAt: row.discovered_at,
    updatedAt: row.updated_at,
  };
}

function toPost(row: PostDbRow): LeadPost {
  return {
    id: row.id,
    sourceUrl: row.source_url,
    content: row.content ?? "",
    authorHandle: row.author_handle,
    discoveredAt: row.discovered_at,
  };
}

/** The status of each lead, looked up once for a whole list rather than once per row. */
async function leadStatuses(
  supabase: ServerSupabase,
  leadIds: readonly (string | null)[],
): Promise<Map<string, LeadStatus>> {
  const ids = [...new Set(leadIds.filter((id): id is string => id !== null))];
  const statuses = new Map<string, LeadStatus>();
  if (ids.length === 0) return statuses;

  const { data, error } = await supabase.from("leads").select("id, status").in("id", ids);
  if (error) throw new Error("Could not load your leads.");
  for (const row of (data ?? []) as { id: string; status: LeadStatus }[]) {
    statuses.set(row.id, row.status);
  }
  return statuses;
}

/** The newest captures, with the status of the lead each one belongs to. */
export async function loadRecentCaptures(supabase: ServerSupabase, limit = 25): Promise<CaptureRow[]> {
  const { data, error } = await supabase
    .from("raw_posts")
    .select(POST_COLUMNS)
    .order("discovered_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error("Could not load your captures.");

  const rows = (data ?? []) as PostDbRow[];
  const statuses = await leadStatuses(
    supabase,
    rows.map((row) => row.lead_id),
  );

  return rows.map((row) => ({
    id: row.id,
    leadId: row.lead_id,
    sourceUrl: row.source_url,
    preview: previewOf(row.content),
    authorHandle: row.author_handle,
    discoveredAt: row.discovered_at,
    status: row.lead_id === null ? null : (statuses.get(row.lead_id) ?? null),
  }));
}

/** Leads that passed scoring, highest score first. Leads still waiting for scoring are left out. */
export async function loadQualifiedLeads(supabase: ServerSupabase, limit = 100): Promise<LeadRow[]> {
  const { data, error } = await supabase
    .from("leads")
    .select(LEAD_COLUMNS)
    .in("status", [...QUALIFIED_OR_LATER])
    .order("current_score", { ascending: false, nullsFirst: false })
    .order("discovered_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error("Could not load your leads.");
  return ((data ?? []) as LeadDbRow[]).map(toLead);
}

/** One lead with its posts and its history. Returns null when the lead is not in this workspace. */
export async function loadLeadDetail(supabase: ServerSupabase, leadId: string): Promise<LeadDetail | null> {
  const { data: leadData, error: leadError } = await supabase
    .from("leads")
    .select(LEAD_COLUMNS)
    .eq("id", leadId)
    .maybeSingle<LeadDbRow>();
  if (leadError) throw new Error("Could not load this lead.");
  if (!leadData) return null;

  const [postsResult, eventsResult] = await Promise.all([
    supabase
      .from("raw_posts")
      .select(POST_COLUMNS)
      .eq("lead_id", leadId)
      .order("discovered_at", { ascending: true }),
    supabase
      .from("activity_logs")
      .select("action, at")
      .eq("entity_type", "lead")
      .eq("entity_id", leadId)
      .order("at", { ascending: true })
      .limit(50),
  ]);
  if (postsResult.error || eventsResult.error) throw new Error("Could not load this lead.");

  return {
    lead: toLead(leadData),
    posts: ((postsResult.data ?? []) as PostDbRow[]).map(toPost),
    events: (eventsResult.data ?? []) as LeadEvent[],
  };
}
