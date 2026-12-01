import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { StorageAdapter } from "./storage.js";
import type {
  ActorType,
  EventKind,
  EventRecord,
  MemoryCategory,
  MemoryRecord,
  MemoryStatus,
  PendingReviewItem,
  Space,
  SpaceKind,
  TrustTier
} from "./types.js";

const TRUST_ORDER: Record<TrustTier, number> = {
  T0: 0,
  T1: 1,
  T2: 2,
  T3: 3
};

export function allowedTrustTiers(minTrust?: TrustTier): TrustTier[] {
  if (!minTrust) {
    return ["T0", "T1", "T2", "T3"];
  }
  const threshold = TRUST_ORDER[minTrust];
  return (["T0", "T1", "T2", "T3"] as TrustTier[]).filter(
    (t) => TRUST_ORDER[t] <= threshold
  );
}

/**
 * Safely convert free-text query into an FTS5 MATCH expression.
 */
export function buildFtsMatchQuery(rawQuery: string): string | null {
  const tokens = rawQuery
    .trim()
    .split(/[^\p{L}\p{N}_]+/u)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  if (tokens.length === 0) {
    return null;
  }

  return tokens.map((t) => `"${t.replace(/"/g, '""')}"`).join(" OR ");
}

export class ElephantDB implements StorageAdapter {
  public readonly dbPath: string;
  private readonly db: DatabaseSync;
  private inTransaction = false;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
    if (dbPath !== ":memory:") {
      mkdirSync(dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec("PRAGMA foreign_keys = ON;");
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA synchronous = NORMAL;");
    this.db.exec("PRAGMA busy_timeout = 5000;");
    this.migrate();
  }

  public transaction<T>(fn: () => T): T {
    if (this.inTransaction) {
      return fn();
    }
    this.inTransaction = true;
    this.db.exec("BEGIN IMMEDIATE;");
    try {
      const result = fn();
      this.db.exec("COMMIT;");
      return result;
    } catch (err) {
      try {
        this.db.exec("ROLLBACK;");
      } catch {
        // ignore rollback error if already rolled back
      }
      throw err;
    } finally {
      this.inTransaction = false;
    }
  }

  public getBusyTimeout(): number {
    const row = this.db.prepare("PRAGMA busy_timeout;").get() as
      | { timeout?: number; busy_timeout?: number }
      | undefined;
    return Number(row?.timeout ?? row?.busy_timeout ?? 0);
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS spaces (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL CHECK (kind IN ('personal', 'business', 'firm', 'client', 'matter')),
        slug TEXT NOT NULL UNIQUE,
        wall INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY,
        space_id TEXT NOT NULL REFERENCES spaces(id),
        kind TEXT NOT NULL,
        actor_type TEXT NOT NULL CHECK (actor_type IN ('owner', 'agent', 'system')),
        actor_ref TEXT NOT NULL,
        trust_tier TEXT NOT NULL CHECK (trust_tier IN ('T0', 'T1', 'T2', 'T3')),
        payload_json TEXT NOT NULL,
        source_quote TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS memories (
        id TEXT PRIMARY KEY,
        space_id TEXT NOT NULL REFERENCES spaces(id),
        category TEXT NOT NULL CHECK (category IN ('fact', 'decision', 'preference', 'episodic', 'handoff')),
        content TEXT NOT NULL,
        trust_tier TEXT NOT NULL CHECK (trust_tier IN ('T0', 'T1', 'T2', 'T3')),
        status TEXT NOT NULL CHECK (status IN ('active', 'pending_review', 'rejected', 'superseded')),
        origin_event_id TEXT NOT NULL REFERENCES events(id),
        valid_from TEXT NOT NULL,
        valid_to TEXT,
        recorded_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_events_space_created
        ON events(space_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_memories_space_status
        ON memories(space_id, status, category);

      CREATE TRIGGER IF NOT EXISTS events_no_update
      BEFORE UPDATE ON events
      BEGIN
        SELECT RAISE(ABORT, 'L1 events table is append-only');
      END;

      CREATE TRIGGER IF NOT EXISTS events_no_delete
      BEFORE DELETE ON events
      BEGIN
        SELECT RAISE(ABORT, 'L1 events table is append-only');
      END;
    `);

    this.ensureFtsTable();
  }

  public ensureFtsTable(): void {
    this.db.exec(`
      CREATE VIRTUAL TABLE IF NOT EXISTS memories_fts USING fts5(
        memory_id UNINDEXED,
        space_id UNINDEXED,
        content
      );
    `);
  }

  public close(): void {
    this.db.close();
  }

  /** Exposed for testing E-06 (dropping memories_fts to verify deterministic rebuild). */
  public execRaw(sql: string): void {
    this.db.exec(sql);
  }

  // --- Spaces ---

  public createSpace(space: Space): Space {
    const stmt = this.db.prepare(
      `INSERT INTO spaces (id, kind, slug, wall, created_at)
       VALUES (?, ?, ?, ?, ?)`
    );
    stmt.run(space.id, space.kind, space.slug, space.wall, space.created_at);
    return space;
  }

  public getSpaceBySlug(slug: string): Space | null {
    const stmt = this.db.prepare(
      `SELECT id, kind, slug, wall, created_at FROM spaces WHERE slug = ?`
    );
    const row = stmt.get(slug) as Space | undefined;
    return row ?? null;
  }

  public getSpaceById(id: string): Space | null {
    const stmt = this.db.prepare(
      `SELECT id, kind, slug, wall, created_at FROM spaces WHERE id = ?`
    );
    const row = stmt.get(id) as Space | undefined;
    return row ?? null;
  }

  public listSpaces(): Space[] {
    const stmt = this.db.prepare(
      `SELECT id, kind, slug, wall, created_at FROM spaces ORDER BY slug ASC`
    );
    return stmt.all() as unknown as Space[];
  }

  // --- L1 Append-Only Events ---

  public appendEvent(event: EventRecord): EventRecord {
    const stmt = this.db.prepare(
      `INSERT INTO events (id, space_id, kind, actor_type, actor_ref, trust_tier, payload_json, source_quote, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    stmt.run(
      event.id,
      event.space_id,
      event.kind,
      event.actor_type,
      event.actor_ref,
      event.trust_tier,
      event.payload_json,
      event.source_quote,
      event.created_at
    );
    return event;
  }

  public listEvents(spaceId: string, limit = 100): EventRecord[] {
    const stmt = this.db.prepare(
      `SELECT id, space_id, kind, actor_type, actor_ref, trust_tier, payload_json, source_quote, created_at
       FROM events
       WHERE space_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT ?`
    );
    return stmt.all(spaceId, limit) as unknown as EventRecord[];
  }

  // --- Memories ---

  public insertMemory(memory: MemoryRecord): MemoryRecord {
    const stmt = this.db.prepare(
      `INSERT INTO memories (id, space_id, category, content, trust_tier, status, origin_event_id, valid_from, valid_to, recorded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    stmt.run(
      memory.id,
      memory.space_id,
      memory.category,
      memory.content,
      memory.trust_tier,
      memory.status,
      memory.origin_event_id,
      memory.valid_from,
      memory.valid_to,
      memory.recorded_at
    );

    if (memory.status === "active") {
      this.indexMemoryInFts(memory);
    }

    return memory;
  }

  public indexMemoryInFts(memory: Pick<MemoryRecord, "id" | "space_id" | "content">): void {
    this.ensureFtsTable();
    const del = this.db.prepare(`DELETE FROM memories_fts WHERE memory_id = ?`);
    del.run(memory.id);
    const ins = this.db.prepare(
      `INSERT INTO memories_fts (memory_id, space_id, content) VALUES (?, ?, ?)`
    );
    ins.run(memory.id, memory.space_id, memory.content);
  }

  public removeMemoryFromFts(memoryId: string): void {
    this.ensureFtsTable();
    const del = this.db.prepare(`DELETE FROM memories_fts WHERE memory_id = ?`);
    del.run(memoryId);
  }

  /**
   * Deterministic L2 rebuild from L1 `memories` table.
   */
  public rebuildFtsIndex(): { indexedCount: number } {
    this.db.exec(`DROP TABLE IF EXISTS memories_fts;`);
    this.ensureFtsTable();

    const active = this.db
      .prepare(
        `SELECT id, space_id, content FROM memories WHERE status = 'active' ORDER BY recorded_at ASC, id ASC`
      )
      .all() as unknown as Array<{ id: string; space_id: string; content: string }>;

    const ins = this.db.prepare(
      `INSERT INTO memories_fts (memory_id, space_id, content) VALUES (?, ?, ?)`
    );

    for (const row of active) {
      ins.run(row.id, row.space_id, row.content);
    }

    return { indexedCount: active.length };
  }

  public getMemoryById(id: string): MemoryRecord | null {
    const stmt = this.db.prepare(
      `SELECT id, space_id, category, content, trust_tier, status, origin_event_id, valid_from, valid_to, recorded_at
       FROM memories
       WHERE id = ?`
    );
    const row = stmt.get(id) as MemoryRecord | undefined;
    return row ?? null;
  }

  public updateMemoryStatus(id: string, status: MemoryStatus): void {
    const stmt = this.db.prepare(`UPDATE memories SET status = ? WHERE id = ?`);
    stmt.run(status, id);
    const updated = this.getMemoryById(id);
    if (!updated) return;
    if (status === "active") {
      this.indexMemoryInFts(updated);
    } else {
      this.removeMemoryFromFts(id);
    }
  }

  public listMemories(
    spaceId: string,
    options?: {
      status?: MemoryStatus;
      category?: MemoryCategory;
      excludeT3?: boolean;
      limit?: number;
    }
  ): MemoryRecord[] {
    const clauses: string[] = ["space_id = ?"];
    const params: Array<string | number> = [spaceId];

    if (options?.status) {
      clauses.push("status = ?");
      params.push(options.status);
    }
    if (options?.category) {
      clauses.push("category = ?");
      params.push(options.category);
    }
    if (options?.excludeT3) {
      clauses.push("trust_tier != 'T3'");
    }

    const limit = options?.limit ?? 500;
    params.push(limit);

    const sql = `
      SELECT id, space_id, category, content, trust_tier, status, origin_event_id, valid_from, valid_to, recorded_at
      FROM memories
      WHERE ${clauses.join(" AND ")}
      ORDER BY recorded_at ASC, id ASC
      LIMIT ?
    `;

    return this.db.prepare(sql).all(...params) as unknown as MemoryRecord[];
  }

  public listPendingReviews(spaceId?: string): PendingReviewItem[] {
    const whereSpace = spaceId ? "AND m.space_id = ?" : "";
    const sql = `
      SELECT
        m.id,
        m.space_id,
        s.slug AS space_slug,
        m.category,
        m.content,
        m.trust_tier,
        m.status,
        m.origin_event_id,
        m.valid_from,
        m.valid_to,
        m.recorded_at,
        e.actor_type,
        e.actor_ref,
        e.source_quote,
        e.payload_json
      FROM memories m
      JOIN spaces s ON s.id = m.space_id
      JOIN events e ON e.id = m.origin_event_id
      WHERE m.status = 'pending_review'
      ${whereSpace}
      ORDER BY m.recorded_at DESC, m.id DESC
    `;

    const rows = (
      spaceId ? this.db.prepare(sql).all(spaceId) : this.db.prepare(sql).all()
    ) as unknown as Array<PendingReviewItem & { payload_json: string }>;

    return rows.map((row) => {
      let targetPath: string | null = null;
      try {
        const parsed = JSON.parse(row.payload_json) as { path?: string };
        if (typeof parsed.path === "string") {
          targetPath = parsed.path;
        }
      } catch {
        // ignore malformed payload
      }
      const { payload_json: _ignored, ...rest } = row;
      return {
        ...rest,
        target_path: targetPath
      };
    });
  }

  public countPendingReviews(spaceId: string): number {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM memories WHERE space_id = ? AND status = 'pending_review'`
      )
      .get(spaceId) as { cnt: number };
    return Number(row?.cnt ?? 0);
  }

  public countActiveMemories(spaceId: string): number {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM memories WHERE space_id = ? AND status = 'active'`
      )
      .get(spaceId) as { cnt: number };
    return Number(row?.cnt ?? 0);
  }

  /**
   * SQL-walled FTS5 search: strictly filters by `space_id` in BOTH `memories_fts` and `memories`.
   */
  public searchMemoriesFts(
    spaceId: string,
    query: string,
    options?: { minTrust?: TrustTier; limit?: number }
  ): Array<MemoryRecord & { source_quote: string | null; rank: number }> {
    this.ensureFtsTable();
    const ftsQuery = buildFtsMatchQuery(query);
    if (!ftsQuery) {
      return [];
    }

    const tiers = allowedTrustTiers(options?.minTrust);
    const tierPlaceholders = tiers.map(() => "?").join(", ");
    const limit = options?.limit ?? 20;

    const sql = `
      SELECT
        m.id,
        m.space_id,
        m.category,
        m.content,
        m.trust_tier,
        m.status,
        m.origin_event_id,
        m.valid_from,
        m.valid_to,
        m.recorded_at,
        e.source_quote,
        bm25(memories_fts) AS rank
      FROM memories_fts
      JOIN memories m ON m.id = memories_fts.memory_id
      JOIN events e ON e.id = m.origin_event_id
      WHERE memories_fts MATCH ?
        AND memories_fts.space_id = ?
        AND m.space_id = ?
        AND m.status = 'active'
        AND m.trust_tier IN (${tierPlaceholders})
      ORDER BY rank ASC, m.recorded_at DESC
      LIMIT ?
    `;

    return this.db
      .prepare(sql)
      .all(ftsQuery, spaceId, spaceId, ...tiers, limit) as unknown as Array<
      MemoryRecord & { source_quote: string | null; rank: number }
    >;
  }

  /**
   * Direct SQL space-walled query (used alongside FTS5 for E-01 verification and non-FTS filtering).
   */
  public queryMemoriesSql(
    spaceId: string,
    substring: string,
    options?: { minTrust?: TrustTier; limit?: number }
  ): Array<MemoryRecord & { source_quote: string | null }> {
    const tiers = allowedTrustTiers(options?.minTrust);
    const tierPlaceholders = tiers.map(() => "?").join(", ");
    const limit = options?.limit ?? 20;

    const sql = `
      SELECT
        m.id,
        m.space_id,
        m.category,
        m.content,
        m.trust_tier,
        m.status,
        m.origin_event_id,
        m.valid_from,
        m.valid_to,
        m.recorded_at,
        e.source_quote
      FROM memories m
      JOIN events e ON e.id = m.origin_event_id
      WHERE m.space_id = ?
        AND m.status = 'active'
        AND m.trust_tier IN (${tierPlaceholders})
        AND LOWER(m.content) LIKE ?
      ORDER BY m.recorded_at DESC
      LIMIT ?
    `;

    return this.db
      .prepare(sql)
      .all(spaceId, ...tiers, `%${substring.toLowerCase()}%`, limit) as unknown as Array<
      MemoryRecord & { source_quote: string | null }
    >;
  }

  public getLatestHandoffMemory(spaceId: string): MemoryRecord | null {
    const row = this.db
      .prepare(
        `SELECT id, space_id, category, content, trust_tier, status, origin_event_id, valid_from, valid_to, recorded_at
         FROM memories
         WHERE space_id = ? AND category = 'handoff' AND status = 'active' AND trust_tier != 'T3'
         ORDER BY recorded_at DESC, id DESC
         LIMIT 1`
      )
      .get(spaceId) as MemoryRecord | undefined;
    return row ?? null;
  }

  public ensureDefaultSpace(slug = "personal", kind: SpaceKind = "personal"): Space {
    const existing = this.getSpaceBySlug(slug);
    if (existing) return existing;
    const now = new Date().toISOString();
    return this.createSpace({
      id: `space_${slug.replace(/[^a-zA-Z0-9_-]/g, "_")}`,
      kind,
      slug,
      wall: 1,
      created_at: now
    });
  }
}

export type { ActorType, EventKind, SpaceKind };
