/** Model tiers from docs/architecture/04. Tier 0 is "no AI" and never reaches a provider. */
export type ModelTier = 1 | 2 | 3;

export interface Message {
  role: "user" | "assistant";
  content: string;
}

export interface CompletionRequest {
  tier: ModelTier;
  system?: string;
  messages: Message[];
  maxTokens: number;
  timeoutMs?: number;
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
}

export interface CompletionResult {
  text: string;
  usage: Usage;
  modelId: string;
  requestId: string | null;
}

export interface ProviderCapabilities {
  structuredOutput: boolean;
  caching: boolean;
  batch: boolean;
}

/**
 * Provider-neutral interface. The rest of the codebase depends on this,
 * never on a vendor SDK, so providers can be swapped later.
 * Structured output (schema-constrained JSON plus Zod re-validation) is a
 * later addition once the triage schemas exist.
 */
export interface LLMProvider {
  readonly name: string;
  readonly capabilities: ProviderCapabilities;
  complete(request: CompletionRequest): Promise<CompletionResult>;
}

export class ProviderConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderConfigError";
  }
}
