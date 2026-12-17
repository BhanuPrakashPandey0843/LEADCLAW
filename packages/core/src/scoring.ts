import { z } from "zod";
import { scoreTier, type ScoreTier } from "./lead";

/**
 * Deterministic lead scoring (README section 8, docs/architecture/04).
 *
 * The language model never assigns a score. Code computes every number from
 * factor values and gate signals, and records why, so any score can be
 * explained and reproduced.
 *
 * The weights are a recommendation the owner has not approved yet, so they are
 * an explicit, validated input rather than a constant buried in the formula.
 */

/** Bump when the formula, gate rules or default weights change. */
export const SCORING_VERSION = "1.0.0";

export const SCORE_FACTORS = [
  "intent",
  "fit",
  "freshness",
  "contactability",
  "clarity",
  "commercialSignal",
] as const;

export type ScoreFactor = (typeof SCORE_FACTORS)[number];

const FACTOR_LABELS: Readonly<Record<ScoreFactor, string>> = {
  intent: "buying intent",
  fit: "skill and service fit",
  freshness: "freshness",
  contactability: "contactability",
  clarity: "requirement clarity",
  commercialSignal: "commercial signal",
};

/** Ordered from weakest to strongest buying signal. */
export const INTENT_STAGES = ["none", "exploring", "early_stage", "committed"] as const;
export type IntentStage = (typeof INTENT_STAGES)[number];

/**
 * Hard caps (README section 8). A capped lead can never score above its cap,
 * whatever its factors say.
 *
 * ASSUMPTION: the docs cap unpaid work when the profile excludes it but give no
 * number. 39, the archive ceiling, is used until the owner decides.
 */
export const GATE_CAPS = Object.freeze({
  fullTimeVacancy: 39,
  promotion: 39,
  spam: 39,
  unrelated: 39,
  genericPost: 39,
  unpaidWhenExcluded: 39,
  belowEarlyStage: 59,
});

export type GateId = keyof typeof GATE_CAPS;

// Every value that crosses a boundary is checked here before any arithmetic.

const unitInterval = z.number().min(0).max(1);

const factorValuesSchema = z.strictObject({
  intent: unitInterval,
  fit: unitInterval,
  freshness: unitInterval,
  contactability: unitInterval,
  clarity: unitInterval,
  commercialSignal: unitInterval,
});

const scoringWeightsSchema = z
  .strictObject({
    intent: z.number().min(0),
    fit: z.number().min(0),
    freshness: z.number().min(0),
    contactability: z.number().min(0),
    clarity: z.number().min(0),
    commercialSignal: z.number().min(0),
  })
  .refine((weights) => Math.abs(SCORE_FACTORS.reduce((sum, f) => sum + weights[f], 0) - 100) < 1e-9, {
    message: "Scoring weights must total 100",
  });

const gateSignalsSchema = z.strictObject({
  engagement: z.enum(["freelance", "full_time", "unknown"]),
  isPromotion: z.boolean(),
  isSpam: z.boolean(),
  isUnrelated: z.boolean(),
  isGeneric: z.boolean(),
  payment: z.enum(["paid", "unpaid", "unknown"]),
  excludeUnpaid: z.boolean(),
  intentStage: z.enum(INTENT_STAGES),
});

const freshnessInputSchema = z.strictObject({
  ageHours: z.number().min(0),
  maxAgeHours: z.number().positive(),
});

export type FactorValues = z.infer<typeof factorValuesSchema>;
export type ScoringWeights = z.infer<typeof scoringWeightsSchema>;
export type GateSignals = z.infer<typeof gateSignalsSchema>;

/** Recommended weights from README section 8. Total 100. Awaiting owner approval. */
export const RECOMMENDED_WEIGHTS: ScoringWeights = Object.freeze({
  intent: 30,
  fit: 25,
  freshness: 15,
  contactability: 15,
  clarity: 10,
  commercialSignal: 5,
});

/** Validates a weights object from configuration or a settings form. */
export function parseScoringWeights(input: unknown): ScoringWeights {
  return scoringWeightsSchema.parse(input);
}

export interface AppliedGate {
  readonly gate: GateId;
  readonly cap: number;
  readonly reason: string;
}

/** Applies every hard gate that fires. Pure: the same signals always give the same result. */
export function evaluateGates(signals: GateSignals): readonly AppliedGate[] {
  const s = gateSignalsSchema.parse(signals);
  const applied: AppliedGate[] = [];
  const fire = (gate: GateId, reason: string): void => {
    applied.push({ gate, cap: GATE_CAPS[gate], reason });
  };

  if (s.engagement === "full_time") {
    fire("fullTimeVacancy", "Full-time vacancy, not a freelance project");
  }
  if (s.isPromotion) fire("promotion", "Promotional post");
  if (s.isSpam) fire("spam", "Spam");
  if (s.isUnrelated) fire("unrelated", "Unrelated to development work");
  if (s.isGeneric) fire("genericPost", "Generic post without a concrete requirement");
  if (s.excludeUnpaid && s.payment === "unpaid") {
    fire("unpaidWhenExcluded", "Unpaid work, which the profile excludes");
  }
  if (INTENT_STAGES.indexOf(s.intentStage) < INTENT_STAGES.indexOf("early_stage")) {
    fire("belowEarlyStage", `Intent stage "${s.intentStage}" is below early stage`);
  }
  return applied;
}

export interface FactorBreakdown {
  readonly factor: ScoreFactor;
  readonly value: number;
  readonly weight: number;
  /** value x weight, rounded to two decimals for display. */
  readonly points: number;
  readonly reason: string;
}

export interface ScoreResult {
  /** Final integer score from 0 to 100, after gates. */
  readonly score: number;
  /** Integer score before gates. */
  readonly rawScore: number;
  /** Lowest gate cap that applies, or 100 when no gate fires. */
  readonly cap: number;
  readonly tier: ScoreTier;
  readonly gates: readonly AppliedGate[];
  readonly breakdown: readonly FactorBreakdown[];
  readonly scoringVersion: string;
}

export interface ScoreLeadInput {
  readonly factors: FactorValues;
  readonly gates: GateSignals;
  /** Defaults to RECOMMENDED_WEIGHTS. Each weight must be non-negative and the total must be 100. */
  readonly weights?: ScoringWeights;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

export function scoreLead(input: ScoreLeadInput): ScoreResult {
  const factors = factorValuesSchema.parse(input.factors);
  const weights = scoringWeightsSchema.parse(input.weights ?? RECOMMENDED_WEIGHTS);
  const gates = evaluateGates(input.gates);

  const breakdown: FactorBreakdown[] = SCORE_FACTORS.map((factor) => {
    const value = factors[factor];
    const weight = weights[factor];
    const points = round2(value * weight);
    return {
      factor,
      value,
      weight,
      points,
      reason: `${FACTOR_LABELS[factor]} at ${Math.round(value * 100)}% of weight ${weight} gives ${points} points`,
    };
  });

  const weighted = SCORE_FACTORS.reduce((sum, factor) => sum + factors[factor] * weights[factor], 0);
  const rawScore = Math.min(100, Math.max(0, Math.round(weighted)));
  const cap = gates.reduce((lowest, gate) => Math.min(lowest, gate.cap), 100);
  const score = Math.min(rawScore, cap);

  return {
    score,
    rawScore,
    cap,
    tier: scoreTier(score),
    gates,
    breakdown,
    scoringVersion: SCORING_VERSION,
  };
}

/**
 * Freshness factor from post age: 1 for a brand-new post, falling linearly to 0
 * at the oldest age the search allows.
 *
 * ASSUMPTION: the docs name the freshness factor but not its curve. Linear decay
 * is the simplest choice that is monotonic and easy to explain.
 */
export function freshnessFromAge(ageHours: number, maxAgeHours: number): number {
  const parsed = freshnessInputSchema.parse({ ageHours, maxAgeHours });
  if (parsed.ageHours >= parsed.maxAgeHours) return 0;
  return 1 - parsed.ageHours / parsed.maxAgeHours;
}
