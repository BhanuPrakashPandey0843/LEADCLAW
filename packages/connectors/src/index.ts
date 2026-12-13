/**
 * Connector contract from README section 7 and docs/architecture/03.
 * This package currently ships types only. No connector is implemented, so
 * nothing here can appear functional before it is. Planned adapters: Hacker
 * News, X API v2, Manual Capture, Freelancer.com (V1), Gmail (V1), Brave (V1).
 */

export type HealthStatus = "ok" | "degraded" | "down";

export interface RateLimitState {
  remaining: number;
  resetAt: Date | null;
  budgetRemaining: number | null;
}

export interface RawItem {
  sourceItemId: string;
  /** Mandatory and immutable: provenance is never lost. */
  sourceUrl: string;
  discoveredAt: Date;
  payload: unknown;
}

export interface NormalizedPost {
  sourceItemId: string;
  sourceUrl: string;
  text: string;
  authorHandle: string | null;
  postedAt: Date | null;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface SearchSpec {
  query: string;
  maxAgeHours: number;
}

export type ContentStorage = "full" | "excerpt" | "pointer";

/** Per-source rules that can be switched off instantly. */
export interface SourcePolicy {
  allowedUses: string[];
  autoSendAllowed: boolean;
  contentStorage: ContentStorage;
  retentionDays: number;
  mustHonorDeletes: boolean;
  aiTrainingAllowed: boolean;
  attribution: string | null;
  dailyBudget: number | null;
}

export interface SourceConnector {
  readonly id: string;
  readonly policy: SourcePolicy;
  healthCheck(): Promise<HealthStatus>;
  checkRateLimit(): Promise<RateLimitState>;
  search(spec: SearchSpec, cursor?: string): Promise<Page<RawItem>>;
  fetchItem(ref: string): Promise<RawItem | "gone">;
  normalize(raw: RawItem): NormalizedPost;
}

/** Fixed error taxonomy shared by every connector. */
export type ConnectorErrorKind =
  | "RateLimited"
  | "AuthExpired"
  | "BudgetExhausted"
  | "PolicyBlocked"
  | "Transient"
  | "Permanent"
  | "SchemaDrift";

export class ConnectorError extends Error {
  constructor(
    readonly kind: ConnectorErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "ConnectorError";
  }
}
