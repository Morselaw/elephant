import type {
  EventRecord,
  MemoryCategory,
  MemoryRecord,
  MemoryStatus,
  PendingReviewItem,
  Space,
  SpaceKind,
  TrustTier
} from "./types.js";

/**
 * Storage contract implemented by local SQLite (`VaultDB`) in v0.1
 * and by Postgres + pgvector + RLS in hosted `Morselaw/supremebrain-vault-cloud`.
 */
export interface StorageAdapter {
  close(): void;
  transaction<T>(fn: () => T): T;

  // Spaces
  createSpace(space: Space): Space;
  getSpaceBySlug(slug: string): Space | null;
  getSpaceById(id: string): Space | null;
  listSpaces(): Space[];
  ensureDefaultSpace(slug?: string, kind?: SpaceKind): Space;

  // L1 Append-Only Events
  appendEvent(event: EventRecord): EventRecord;
  listEvents(spaceId: string, limit?: number): EventRecord[];

  // Memories & L2 Index
  insertMemory(memory: MemoryRecord): MemoryRecord;
  getMemoryById(id: string): MemoryRecord | null;
  updateMemoryStatus(id: string, status: MemoryStatus): void;
  listMemories(
    spaceId: string,
    options?: {
      status?: MemoryStatus;
      category?: MemoryCategory;
      excludeT3?: boolean;
      limit?: number;
    }
  ): MemoryRecord[];
  listPendingReviews(spaceId?: string): PendingReviewItem[];
  countPendingReviews(spaceId: string): number;
  countActiveMemories(spaceId: string): number;
  getLatestHandoffMemory(spaceId: string): MemoryRecord | null;
  rebuildFtsIndex(): { indexedCount: number };

  // SQL-Walled Search
  searchMemoriesFts(
    spaceId: string,
    query: string,
    options?: { minTrust?: TrustTier; limit?: number }
  ): Array<MemoryRecord & { source_quote: string | null; rank: number }>;
  queryMemoriesSql(
    spaceId: string,
    substring: string,
    options?: { minTrust?: TrustTier; limit?: number }
  ): Array<MemoryRecord & { source_quote: string | null }>;
}
