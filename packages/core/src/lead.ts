/** CRM lead states from the architecture documents (docs/architecture/05). */
export const LEAD_STATUSES = [
  "discovered",
  "rejected",
  "qualified",
  "contact_researched",
  "drafted",
  "approved",
  "sent",
  "awaiting_response",
  "interested",
  "proposal_sent",
  "won",
  "lost",
  "declined",
  "stale",
  "source_gone",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

/** Score tiers from the README. Thresholds are pending owner approval. */
export type ScoreTier = "high" | "medium" | "low" | "archive";

export function scoreTier(score: number): ScoreTier {
  if (score >= 80) return "high";
  if (score >= 60) return "medium";
  if (score >= 40) return "low";
  return "archive";
}
