import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  GATE_CAPS,
  RECOMMENDED_WEIGHTS,
  SCORE_FACTORS,
  evaluateGates,
  freshnessFromAge,
  parseScoringWeights,
  scoreLead,
  type FactorValues,
  type GateSignals,
  type IntentStage,
  type ScoreFactor,
} from "./scoring";

const CLEAN: GateSignals = {
  engagement: "freelance",
  isPromotion: false,
  isSpam: false,
  isUnrelated: false,
  isGeneric: false,
  payment: "paid",
  excludeUnpaid: false,
  intentStage: "committed",
};

const ALL_ONES: FactorValues = {
  intent: 1,
  fit: 1,
  freshness: 1,
  contactability: 1,
  clarity: 1,
  commercialSignal: 1,
};

const ALL_ZEROS: FactorValues = {
  intent: 0,
  fit: 0,
  freshness: 0,
  contactability: 0,
  clarity: 0,
  commercialSignal: 0,
};

const GRID = [0, 0.5, 1] as const;

const GATE_SETS: readonly GateSignals[] = [
  CLEAN,
  { ...CLEAN, engagement: "full_time", intentStage: "none" },
  { ...CLEAN, payment: "unpaid", excludeUnpaid: true, isSpam: true },
];

/** Every combination of the six factors on the grid: 3^6 = 729 sets. */
function allFactorSets(): FactorValues[] {
  const sets: FactorValues[] = [];
  for (const intent of GRID)
    for (const fit of GRID)
      for (const freshness of GRID)
        for (const contactability of GRID)
          for (const clarity of GRID)
            for (const commercialSignal of GRID) {
              sets.push({ intent, fit, freshness, contactability, clarity, commercialSignal });
            }
  return sets;
}

function withFactor(factors: FactorValues, factor: ScoreFactor, value: number): FactorValues {
  return { ...factors, [factor]: value };
}

describe("RECOMMENDED_WEIGHTS", () => {
  it("matches README section 8 and totals 100", () => {
    expect(RECOMMENDED_WEIGHTS).toEqual({
      intent: 30,
      fit: 25,
      freshness: 15,
      contactability: 15,
      clarity: 10,
      commercialSignal: 5,
    });
    expect(SCORE_FACTORS.reduce((sum, factor) => sum + RECOMMENDED_WEIGHTS[factor], 0)).toBe(100);
  });
});

describe("scoreLead", () => {
  it("scores a perfect, clean lead at 100 in the high tier", () => {
    const result = scoreLead({ factors: ALL_ONES, gates: CLEAN });
    expect(result).toMatchObject({ score: 100, rawScore: 100, cap: 100, tier: "high", gates: [] });
  });

  it("scores an empty lead at 0 in the archive tier", () => {
    const result = scoreLead({ factors: ALL_ZEROS, gates: CLEAN });
    expect(result).toMatchObject({ score: 0, tier: "archive" });
  });

  it("applies each documented weight to its own factor", () => {
    const factors: FactorValues = {
      intent: 1,
      fit: 0.4,
      freshness: 0.8,
      contactability: 0,
      clarity: 0.5,
      commercialSignal: 1,
    };
    const result = scoreLead({ factors, gates: CLEAN });
    expect(result.breakdown.map((b) => [b.factor, b.points])).toEqual([
      ["intent", 30],
      ["fit", 10],
      ["freshness", 12],
      ["contactability", 0],
      ["clarity", 5],
      ["commercialSignal", 5],
    ]);
    expect(result).toMatchObject({ rawScore: 62, score: 62, tier: "medium" });
  });

  it("explains each factor in plain words", () => {
    const result = scoreLead({ factors: ALL_ONES, gates: CLEAN });
    expect(result.breakdown[0]?.reason).toBe("buying intent at 100% of weight 30 gives 30 points");
  });

  it("uses custom weights when they are valid", () => {
    const weights = { intent: 100, fit: 0, freshness: 0, contactability: 0, clarity: 0, commercialSignal: 0 };
    const result = scoreLead({ factors: { ...ALL_ZEROS, intent: 0.5 }, gates: CLEAN, weights });
    expect(result.score).toBe(50);
  });
});

describe("hard gates", () => {
  it("caps a full-time vacancy at 39 whatever its factors say", () => {
    const result = scoreLead({ factors: ALL_ONES, gates: { ...CLEAN, engagement: "full_time" } });
    expect(result).toMatchObject({ score: 39, rawScore: 100, tier: "archive" });
    expect(result.gates.map((g) => g.gate)).toEqual(["fullTimeVacancy"]);
  });

  it("caps promotions, spam, unrelated and generic posts at 39", () => {
    const flags: Array<Partial<GateSignals>> = [
      { isPromotion: true },
      { isSpam: true },
      { isUnrelated: true },
      { isGeneric: true },
    ];
    for (const flag of flags) {
      expect(scoreLead({ factors: ALL_ONES, gates: { ...CLEAN, ...flag } }).score).toBe(GATE_CAPS.spam);
    }
  });

  it("caps intent below early stage at 59", () => {
    const stages: IntentStage[] = ["none", "exploring"];
    for (const intentStage of stages) {
      const result = scoreLead({ factors: ALL_ONES, gates: { ...CLEAN, intentStage } });
      expect(result).toMatchObject({ score: 59, tier: "low" });
    }
  });

  it("does not cap early-stage or committed intent", () => {
    const stages: IntentStage[] = ["early_stage", "committed"];
    for (const intentStage of stages) {
      expect(scoreLead({ factors: ALL_ONES, gates: { ...CLEAN, intentStage } }).score).toBe(100);
    }
  });

  it("applies the lowest cap when several gates fire together", () => {
    const result = scoreLead({
      factors: ALL_ONES,
      gates: { ...CLEAN, engagement: "full_time", intentStage: "exploring" },
    });
    expect(result.score).toBe(39);
    expect(result.gates.map((g) => g.gate).sort()).toEqual(["belowEarlyStage", "fullTimeVacancy"]);
  });

  it("does not cap a post whose engagement type is unknown", () => {
    expect(scoreLead({ factors: ALL_ONES, gates: { ...CLEAN, engagement: "unknown" } }).score).toBe(100);
  });

  it("caps unpaid work only when the profile excludes it", () => {
    const unpaid = { ...CLEAN, payment: "unpaid" as const };
    expect(scoreLead({ factors: ALL_ONES, gates: { ...unpaid, excludeUnpaid: false } }).score).toBe(100);
    expect(scoreLead({ factors: ALL_ONES, gates: { ...unpaid, excludeUnpaid: true } }).score).toBe(
      GATE_CAPS.unpaidWhenExcluded,
    );
    expect(
      scoreLead({ factors: ALL_ONES, gates: { ...CLEAN, payment: "unknown", excludeUnpaid: true } }).score,
    ).toBe(100);
  });

  it("returns no gates for a clean post", () => {
    expect(evaluateGates(CLEAN)).toEqual([]);
  });

  it("gives every gate a cap between 0 and 100", () => {
    for (const cap of Object.values(GATE_CAPS)) {
      expect(cap).toBeGreaterThanOrEqual(0);
      expect(cap).toBeLessThanOrEqual(100);
    }
  });
});

describe("input validation", () => {
  it("rejects factor values outside 0 to 1, including NaN", () => {
    expect(() => scoreLead({ factors: { ...ALL_ONES, fit: 1.2 }, gates: CLEAN })).toThrow(ZodError);
    expect(() => scoreLead({ factors: { ...ALL_ONES, fit: -0.1 }, gates: CLEAN })).toThrow(ZodError);
    expect(() => scoreLead({ factors: { ...ALL_ONES, fit: Number.NaN }, gates: CLEAN })).toThrow(ZodError);
  });

  it("rejects unknown factor names instead of ignoring them", () => {
    const withExtra = { ...ALL_ONES, bogus: 1 } as FactorValues;
    expect(() => scoreLead({ factors: withExtra, gates: CLEAN })).toThrow(ZodError);
  });

  it("rejects an unknown intent stage", () => {
    const gates = { ...CLEAN, intentStage: "maybe" as unknown as IntentStage };
    expect(() => scoreLead({ factors: ALL_ONES, gates })).toThrow(ZodError);
  });

  it("rejects weights that do not total 100", () => {
    expect(() => parseScoringWeights({ ...RECOMMENDED_WEIGHTS, intent: 40 })).toThrow(ZodError);
  });

  it("rejects negative weights even when the total is 100", () => {
    const weights = { intent: 110, fit: -10, freshness: 0, contactability: 0, clarity: 0, commercialSignal: 0 };
    expect(() => parseScoringWeights(weights)).toThrow(ZodError);
  });
});

describe("invariants over every combination of factor values", () => {
  it("keeps every score an integer from 0 up to its gate cap", () => {
    for (const gates of GATE_SETS) {
      for (const factors of allFactorSets()) {
        const result = scoreLead({ factors, gates });
        expect(Number.isInteger(result.score)).toBe(true);
        expect(result.score).toBeGreaterThanOrEqual(0);
        expect(result.score).toBeLessThanOrEqual(result.cap);
        expect(result.score).toBeLessThanOrEqual(result.rawScore);
      }
    }
  });

  it("never lowers the score when any single factor rises", () => {
    for (const gates of GATE_SETS) {
      for (const factors of allFactorSets()) {
        for (const factor of SCORE_FACTORS) {
          const scores = GRID.map((value) => scoreLead({ factors: withFactor(factors, factor, value), gates }).score);
          expect(scores).toEqual([...scores].sort((a, b) => a - b));
        }
      }
    }
  }, 30_000);
});

describe("freshnessFromAge", () => {
  it("is 1 for a brand-new post, 0.5 at half the maximum age, and 0 at or past it", () => {
    expect(freshnessFromAge(0, 24)).toBe(1);
    expect(freshnessFromAge(12, 24)).toBe(0.5);
    expect(freshnessFromAge(24, 24)).toBe(0);
    expect(freshnessFromAge(48, 24)).toBe(0);
  });

  it("never increases as a post gets older", () => {
    const ages = [0, 1, 2, 6, 12, 23.9, 24, 100];
    const values = ages.map((age) => freshnessFromAge(age, 24));
    expect(values).toEqual([...values].sort((a, b) => b - a));
  });

  it("rejects negative ages and a non-positive maximum age", () => {
    expect(() => freshnessFromAge(-1, 24)).toThrow(ZodError);
    expect(() => freshnessFromAge(1, 0)).toThrow(ZodError);
  });
});
