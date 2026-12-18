import type { LeadStatus } from "@leadclaw/core";

/** Plain-language labels for the lead states in README section 5. Keys are checked against LeadStatus. */
export const STATUS_LABELS: Readonly<Record<LeadStatus, string>> = {
  discovered: "Waiting for scoring",
  rejected: "Rejected",
  qualified: "Qualified",
  contact_researched: "Contact found",
  drafted: "Draft ready",
  approved: "Approved",
  sent: "Sent",
  awaiting_response: "Awaiting reply",
  interested: "Interested",
  proposal_sent: "Proposal sent",
  won: "Won",
  lost: "Lost",
  declined: "Declined",
  stale: "Gone quiet",
  source_gone: "Source removed",
};

/** Statuses a lead reaches only after it has passed scoring. */
export const QUALIFIED_OR_LATER: readonly LeadStatus[] = [
  "qualified",
  "contact_researched",
  "drafted",
  "approved",
  "sent",
  "awaiting_response",
  "interested",
  "proposal_sent",
  "won",
];

export type BadgeTone = "neutral" | "positive" | "warning";

export function statusTone(status: LeadStatus): BadgeTone {
  if (QUALIFIED_OR_LATER.includes(status)) return "positive";
  if (status === "rejected" || status === "lost" || status === "declined" || status === "stale" || status === "source_gone") {
    return "warning";
  }
  return "neutral";
}

export const AI_STATUS_LABELS: Readonly<Record<string, string>> = {
  pending: "Not analyzed yet",
  done: "Analyzed",
  deferred: "Analysis deferred",
  failed: "Analysis failed",
};

export const TIER_LABELS: Readonly<Record<string, string>> = {
  high: "High",
  medium: "Medium",
  low: "Low",
  archive: "Archive",
};

export const ENGAGEMENT_LABELS: Readonly<Record<string, string>> = {
  freelance: "Freelance",
  full_time: "Full-time",
  unknown: "Not stated",
};

export const EVENT_LABELS: Readonly<Record<string, string>> = {
  capture: "Captured from a pasted link",
};
