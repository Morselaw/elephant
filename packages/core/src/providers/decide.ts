import type { MemoryCategory, TrustTier } from "../types.js";

/**
 * Interface stub for future Phase v0.3 local System-One `decide` model (Laya, Apache 2.0).
 * Not invoked in v0.1; all v0.1 write governance is 100% deterministic TypeScript in L4.
 */
export interface DecideContext {
  spaceId: string;
  category: MemoryCategory;
  content: string;
  trustTier: TrustTier;
  existingFacts?: string[];
}

export interface DecideVerdict {
  action: "allow" | "queue_review" | "reject" | "dedupe";
  confidence: number;
  reason: string;
}

export interface DecideProvider {
  readonly name: string;
  evaluate(context: DecideContext): Promise<DecideVerdict>;
}

export class NoopDecideProvider implements DecideProvider {
  public readonly name = "noop-v0.1";

  public async evaluate(_context: DecideContext): Promise<DecideVerdict> {
    return {
      action: "allow",
      confidence: 1,
      reason: "v0.1 deterministic L4 policy handles all write decisions"
    };
  }
}
