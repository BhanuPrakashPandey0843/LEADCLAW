import { describe, expect, it } from "vitest";
import { parseEnv, scoreTier, workerEnvSchema } from "./index";

describe("scoreTier", () => {
  it("maps scores to the documented tiers", () => {
    expect(scoreTier(95)).toBe("high");
    expect(scoreTier(80)).toBe("high");
    expect(scoreTier(79)).toBe("medium");
    expect(scoreTier(40)).toBe("low");
    expect(scoreTier(39)).toBe("archive");
  });
});

describe("parseEnv", () => {
  it("applies defaults and treats empty strings as unset", () => {
    const env = parseEnv(workerEnvSchema, { DATABASE_DIRECT_URL: "postgres://x", LOG_LEVEL: "" });
    expect(env.LOG_LEVEL).toBe("info");
    expect(env.SENDER_MODE).toBe("dry_run");
  });

  it("throws a readable error when a required variable is missing", () => {
    expect(() => parseEnv(workerEnvSchema, {})).toThrow(/DATABASE_DIRECT_URL/);
  });
});
