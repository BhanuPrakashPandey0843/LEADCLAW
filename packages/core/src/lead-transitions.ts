import { LEAD_STATUSES, type LeadStatus } from "./lead";

/**
 * Lead state machine (README section 10, docs/architecture/05).
 *
 * Every allowed move is listed here. Any move that is not listed is refused, so
 * a bug in one part of the code cannot silently skip a step.
 *
 * Safety rule: a lead reaches "sent" only from "approved", and "approved" only
 * from "drafted". This table is the first line of defence for human approval.
 * The send gate in the worker must also check approval before it sends anything.
 */
export const LEAD_TRANSITIONS: Readonly<Record<LeadStatus, readonly LeadStatus[]>> = {
  discovered: ["qualified", "rejected"],
  qualified: ["contact_researched", "source_gone"],
  contact_researched: ["drafted"],
  drafted: ["approved", "source_gone"],
  approved: ["sent"],
  sent: ["awaiting_response"],
  awaiting_response: ["interested", "declined", "stale"],
  interested: ["proposal_sent"],
  proposal_sent: ["won", "lost"],
  rejected: [],
  won: [],
  lost: [],
  declined: [],
  stale: [],
  source_gone: [],
};

export class InvalidLeadTransitionError extends Error {
  constructor(
    readonly from: LeadStatus,
    readonly to: LeadStatus,
  ) {
    super(`Invalid lead transition: ${from} -> ${to}`);
    this.name = "InvalidLeadTransitionError";
  }
}

export function isLeadStatus(value: unknown): value is LeadStatus {
  return typeof value === "string" && (LEAD_STATUSES as readonly string[]).includes(value);
}

export function canTransition(from: LeadStatus, to: LeadStatus): boolean {
  if (!isLeadStatus(from) || !isLeadStatus(to)) return false;
  return LEAD_TRANSITIONS[from].includes(to);
}

/** Throws InvalidLeadTransitionError unless the move is listed in LEAD_TRANSITIONS. */
export function assertTransition(from: LeadStatus, to: LeadStatus): void {
  if (!canTransition(from, to)) {
    throw new InvalidLeadTransitionError(from, to);
  }
}

export function allowedTransitions(from: LeadStatus): readonly LeadStatus[] {
  if (!isLeadStatus(from)) {
    throw new TypeError(`Unknown lead status: ${String(from)}`);
  }
  return LEAD_TRANSITIONS[from];
}

/** A terminal status has no outgoing moves. The lead is closed. */
export function isTerminal(status: LeadStatus): boolean {
  return allowedTransitions(status).length === 0;
}
