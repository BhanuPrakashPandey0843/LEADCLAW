import Anthropic from "@anthropic-ai/sdk";
import {
  ProviderConfigError,
  type CompletionRequest,
  type CompletionResult,
  type LLMProvider,
  type ModelTier,
} from "./provider";

/** Default model per tier. Pin and re-evaluate against the golden set before changing. */
export const DEFAULT_ANTHROPIC_MODELS: Record<ModelTier, string> = {
  1: "claude-haiku-5-5",
  2: "claude-sonnet-5-5",
  3: "claude-opus-5-5",
};

export interface AnthropicProviderOptions {
  /** Server-side only. Never pass a key from browser code. */
  apiKey?: string | undefined;
  models?: Partial<Record<ModelTier, string>>;
}

/**
 * Anthropic implementation of LLMProvider.
 * Constructing it makes no network call and does not require a key; the key is
 * checked, and the SDK client created, only when complete() is first used.
 */
export class AnthropicProvider implements LLMProvider {
  readonly name = "anthropic";
  readonly capabilities = { structuredOutput: false, caching: true, batch: true } as const;

  private client: Anthropic | undefined;
  private readonly models: Record<ModelTier, string>;
  private readonly apiKey: string | undefined;

  constructor(options: AnthropicProviderOptions = {}) {
    this.apiKey = options.apiKey;
    this.models = { ...DEFAULT_ANTHROPIC_MODELS, ...options.models };
  }

  private getClient(): Anthropic {
    if (!this.apiKey) {
      throw new ProviderConfigError("ANTHROPIC_API_KEY is not set; cannot call the Claude API.");
    }
    this.client ??= new Anthropic({ apiKey: this.apiKey });
    return this.client;
  }

  async complete(request: CompletionRequest): Promise<CompletionResult> {
    const client = this.getClient();
    const modelId = this.models[request.tier];

    const message = await client.messages.create(
      {
        model: modelId,
        max_tokens: request.maxTokens,
        messages: request.messages,
        ...(request.system ? { system: request.system } : {}),
      },
      request.timeoutMs ? { timeout: request.timeoutMs } : undefined,
    );

    const text = message.content
      .map((block) => (block.type === "text" ? block.text : ""))
      .join("");

    return {
      text,
      usage: {
        inputTokens: message.usage.input_tokens,
        outputTokens: message.usage.output_tokens,
      },
      modelId,
      requestId: (message as { _request_id?: string | null })._request_id ?? null,
    };
  }
}
