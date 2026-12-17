import { describe, expect, it } from "vitest";
import { LEAD_STATUSES, type LeadStatus } from "./lead";
import {
  InvalidLeadTransitionError,
  LEAD_TRANSITIONS,
  allowedTransitions,
  assertTransition,
  canTransition,
  isLeadStatus,
  isTerminal,
} from "./lead-transitions";

type Edge = [LeadStatus, LeadStatus];

const allEdges = (): Edge[] =>
  LEAD_STATUSES.flatMap((from) => LEAD_TRANSITIONS[from].map((to): Edge => [from, to]));

const sourcesOf = (target: LeadStatus): LeadStatus[] =>
  allEdges()
    .filter(([, to]) => to === target)
    .map(([from]) => from);

/** Every status reachable from `start`, including `start` itself. */
function reachableFrom(start: LeadStatus, seen = new Set<LeadStatus>()): Set<LeadStatus> {
  if (seen.has(start)) return seen;
  seen.add(start);
  for (const next of LEAD_TRANSITIONS[start]) reachableFrom(next, seen);
  return seen;
}

const HAPPY_PATH: Edge[] = [
  ["discovered", "qualified"],
  ["qualified", "contact_researched"],
  ["contact_researched", "drafted"],
  ["drafted", "approved"],
  ["approved", "sent"],
  ["sent", "awaiting_response"],
  ["awaiting_response", "interested"],
  ["interested", "proposal_sent"],
  ["proposal_sent", "won"],
];

const BLOCKED: Edge[] = [
  ["discovered", "won"],
  ["drafted", "sent"],
  ["qualified", "sent"],
  ["rejected", "qualified"],
  ["won", "lost"],
  ["sent", "won"],
  ["awaiting_response", "sent"],
];

describe("transition table", () => {
  it("has exactly one entry per lead status, each pointing only at known statuses", () => {
    expect(Object.keys(LEAD_TRANSITIONS).sort()).toEqual([...LEAD_STATUSES].sort());
    for (const [from, to] of allEdges()) {
      expect(isLeadStatus(to), `${from} -> ${to}`).toBe(true);
    }
  });

  it("has no self loops and no duplicate moves", () => {
    for (const status of LEAD_STATUSES) {
      const targets = LEAD_TRANSITIONS[status];
      expect(targets).not.toContain(status);
      expect(new Set(targets).size).toBe(targets.length);
    }
  });

  it("is closed to the six terminal outcomes only", () => {
    expect(LEAD_STATUSES.filter(isTerminal).sort()).toEqual([
      "declined",
      "lost",
      "rejected",
      "source_gone",
      "stale",
      "won",
    ]);
  });

  it("lets every lead reach a closed state, so no lead can get stuck", () => {
    const closed = LEAD_STATUSES.filter(isTerminal);
    for (const status of LEAD_STATUSES) {
      if (isTerminal(status)) continue;
      const reachable = reachableFrom(status);
      expect(closed.some((c) => reachable.has(c)), `${status} has no route to a closed state`).toBe(true);
    }
  });

  it("can reach every status from discovered, so no status is orphaned", () => {
    expect([...reachableFrom("discovered")].sort()).toEqual([...LEAD_STATUSES].sort());
  });
});

describe("human approval cannot be skipped", () => {
  it("reaches sent only from approved", () => {
    expect(sourcesOf("sent")).toEqual(["approved"]);
  });

  it("reaches approved only from drafted", () => {
    expect(sourcesOf("approved")).toEqual(["drafted"]);
  });

  it("reaches awaiting_response only from sent", () => {
    expect(sourcesOf("awaiting_response")).toEqual(["sent"]);
  });

  it("refuses a direct move from drafted to sent", () => {
    expect(canTransition("drafted", "sent")).toBe(false);
  });
});

describe("allowed and refused moves", () => {
  it.each(HAPPY_PATH)("allows %s -> %s", (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  it.each(BLOCKED)("refuses %s -> %s", (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });

  it("names both states in the error when a move is refused", () => {
    expect(() => assertTransition("drafted", "sent")).toThrow(InvalidLeadTransitionError);
    expect(() => assertTransition("drafted", "sent")).toThrow("drafted -> sent");
  });

  it("does not throw for a move that is allowed", () => {
    expect(() => assertTransition("approved", "sent")).not.toThrow();
  });

  it("keeps the rejected status closed", () => {
    expect(allowedTransitions("rejected")).toEqual([]);
    expect(isTerminal("rejected")).toBe(true);
  });
});

describe("unknown values", () => {
  it("refuses moves involving a value that is not a lead status", () => {
    const bogus = "shipped" as unknown as LeadStatus;
    expect(canTransition(bogus, "sent")).toBe(false);
    expect(canTransition("drafted", bogus)).toBe(false);
  });

  it("throws a TypeError when asked for the moves of an unknown status", () => {
    const bogus = "shipped" as unknown as LeadStatus;
    expect(() => allowedTransitions(bogus)).toThrow(TypeError);
  });

  it("recognises real status names only", () => {
    expect(isLeadStatus("sent")).toBe(true);
    expect(isLeadStatus("shipped")).toBe(false);
    expect(isLeadStatus(42)).toBe(false);
  });
});
