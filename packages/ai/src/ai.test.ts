import { describe, expect, it } from "vitest";
import { AnthropicProvider, ProviderConfigError } from "./index";

describe("AnthropicProvider", () => {
  it("can be constructed without an API key and makes no network call", () => {
    expect(() => new AnthropicProvider()).not.toThrow();
  });

  it("refuses to complete without a key", async () => {
    const provider = new AnthropicProvider();
    await expect(
      provider.complete({ tier: 1, messages: [{ role: "user", content: "hi" }], maxTokens: 10 }),
    ).rejects.toBeInstanceOf(ProviderConfigError);
  });
});
