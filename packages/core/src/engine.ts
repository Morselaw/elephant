import { join, resolve } from "node:path";
import { PushCompiler, parseHandoffMemory } from "./compiler.js";
import { ElephantDB, allowedTrustTiers } from "./db.js";
import { NotFoundError } from "./errors.js";
import { PolicyEngine } from "./policy.js";
import type {
  CompiledFile,
  ElephantAdapter,
  EventRecord,
  HandoffInput,
  HandoffResult,
  MemoryCategory,
  MemoryRecord,
  MemoryStatus,
  PendingReviewItem,
  RecallItem,
  RememberInput,
  RememberResult,
  Space,
  SpaceKind,
  StatusResult,
  TrustTier,
  VaultFile,
  WriteFileInput,
  WriteFileResult
} from "./types.js";
import { VaultManager, validateSpaceSlug } from "./vault.js";

export interface ElephantEngineOptions {
  vaultDir: string;
  dbPath?: string;
}

export class ElephantEngine {
  public readonly vaultDir: string;
  public readonly dbPath: string;
  public readonly db: ElephantDB;
  public readonly vault: VaultManager;
  public readonly policy: PolicyEngine;
  public readonly compiler: PushCompiler;

  constructor(options: ElephantEngineOptions) {
    this.vaultDir = resolve(options.vaultDir);
    this.dbPath = options.dbPath ?? join(this.vaultDir, ".elephant", "elephant.db");
    this.vault = new VaultManager(this.vaultDir);
    this.db = new ElephantDB(this.dbPath);
    this.policy = new PolicyEngine(this.db, this.vault);
    this.compiler = new PushCompiler(this.db, this.vault);
  }

  public close(): void {
    this.db.close();
  }

  public initSpace(slug = "personal", kind: SpaceKind = "personal"): Space {
    const safeSlug = validateSpaceSlug(slug);
    const existing = this.db.getSpaceBySlug(safeSlug);
    const space =
      existing ??
      this.db.createSpace({
        id: `space_${safeSlug.replace(/[^a-zA-Z0-9_-]/g, "_")}`,
        kind,
        slug: safeSlug,
        wall: 1,
        created_at: new Date().toISOString()
      });

    this.vault.initSpaceFiles(space.slug);
    return space;
  }

  public listSpaces(): Space[] {
    return this.db.listSpaces();
  }

  public getSpace(slugOrId: string): Space {
    const bySlug = this.db.getSpaceBySlug(slugOrId);
    if (bySlug) return bySlug;
    const byId = this.db.getSpaceById(slugOrId);
    if (byId) return byId;
    throw new NotFoundError(`Space "${slugOrId}" does not exist.`);
  }

  public status(spaceSlug = "personal"): StatusResult {
    const space = this.getSpace(spaceSlug);
    const input = this.compiler.buildInput(space);
    const files = this.vault
      .listFiles(space.slug)
      .map((f) => ({ path: f.path, version: f.version }));
    const latestRow = this.db.getLatestHandoffMemory(space.id);

    return {
      space,
      vault_version: input.vault_version,
      pending_review_count: this.db.countPendingReviews(space.id),
      files,
      active_memory_count: this.db.countActiveMemories(space.id),
      latest_handoff: latestRow ? parseHandoffMemory(latestRow.content) : null
    };
  }

  /**
   * SQL-walled FTS5 search over active memories + space-scoped Markdown files.
   */
  public recall(input: {
    space: string;
    query: string;
    min_trust?: TrustTier;
    limit?: number;
  }): RecallItem[] {
    const space = this.getSpace(input.space);
    const limit = input.limit ?? 20;
    const results: RecallItem[] = [];

    // 1. SQL-walled FTS5 query on memories_fts + memories
    const ftsHits = this.db.searchMemoriesFts(space.id, input.query, {
      minTrust: input.min_trust,
      limit
    });

    for (const hit of ftsHits) {
      results.push({
        id: hit.id,
        source: "memory",
        space_id: hit.space_id,
        category: hit.category,
        content: hit.content,
        trust_tier: hit.trust_tier,
        origin_event_id: hit.origin_event_id,
        source_quote: hit.source_quote,
        recorded_at: hit.recorded_at,
        rank: hit.rank
      });
    }

    // 2. Space-scoped Markdown file search (T0 canonical files)
    const allowedTiers = allowedTrustTiers(input.min_trust);
    if (allowedTiers.includes("T0")) {
      const terms = input.query
        .toLowerCase()
        .split(/[^\p{L}\p{N}_]+/u)
        .filter((t) => t.length > 0);

      if (terms.length > 0) {
        const files = this.vault.listFiles(space.slug);
        for (const file of files) {
          const lower = file.content.toLowerCase();
          const matchedTerms = terms.filter((t) => lower.includes(t));
          if (matchedTerms.length > 0) {
            results.push({
              id: `file:${space.id}:${file.path}`,
              source: "file",
              space_id: space.id,
              path: file.path,
              content: file.content,
              trust_tier: "T0",
              rank: -matchedTerms.length
            });
          }
        }
      }
    }

    return results.slice(0, limit);
  }

  public remember(input: RememberInput): RememberResult {
    const space = this.getSpace(input.space);
    return this.policy.remember(space, input);
  }

  public readFile(input: { space: string; path: string }): VaultFile {
    const space = this.getSpace(input.space);
    return this.vault.readFile(space.slug, input.path);
  }

  public listFiles(spaceSlug: string): VaultFile[] {
    const space = this.getSpace(spaceSlug);
    return this.vault.listFiles(space.slug);
  }

  public writeFile(input: WriteFileInput): WriteFileResult {
    const space = this.getSpace(input.space);
    return this.policy.writeFile(space, input);
  }

  public handoff(input: HandoffInput): HandoffResult {
    const space = this.getSpace(input.space);
    return this.policy.handoff(space, input);
  }

  public listPendingReviews(spaceSlug?: string): PendingReviewItem[] {
    if (!spaceSlug) {
      return this.db.listPendingReviews();
    }
    const space = this.getSpace(spaceSlug);
    return this.db.listPendingReviews(space.id);
  }

  public approveMemory(
    memoryId: string,
    reviewer = "owner"
  ): { memory: MemoryRecord; event_id: string } {
    return this.policy.approveMemory(memoryId, reviewer);
  }

  public rejectMemory(
    memoryId: string,
    reviewer = "owner",
    reason?: string
  ): { memory: MemoryRecord; event_id: string } {
    return this.policy.rejectMemory(memoryId, reviewer, reason);
  }

  public listEvents(spaceSlug: string, limit = 100): EventRecord[] {
    const space = this.getSpace(spaceSlug);
    return this.db.listEvents(space.id, limit);
  }

  public listMemories(
    spaceSlug: string,
    options?: { status?: MemoryStatus; category?: MemoryCategory; excludeT3?: boolean }
  ): MemoryRecord[] {
    const space = this.getSpace(spaceSlug);
    return this.db.listMemories(space.id, options);
  }

  public rebuildIndex(): { indexedCount: number } {
    return this.db.rebuildFtsIndex();
  }

  public async compile(
    spaceSlug: string,
    adapters: ElephantAdapter[],
    options?: { writeOutDir?: string; rebuildFts?: boolean }
  ): Promise<{
    vault_version: string;
    space_id: string;
    artifacts: Record<string, CompiledFile[]>;
  }> {
    if (options?.rebuildFts) {
      this.db.rebuildFtsIndex();
    }
    const space = this.getSpace(spaceSlug);
    const outDir = options?.writeOutDir ?? join(this.vaultDir, ".elephant", "compiled");
    return this.compiler.compileWithAdapters(space, adapters, {
      writeOutDir: outDir
    });
  }
}
