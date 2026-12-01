import { randomUUID } from "node:crypto";
import type { StorageAdapter } from "./storage.js";
import { NotFoundError, PolicyError, VersionConflictError } from "./errors.js";
import { screenUntrustedInput } from "./ingest-guard.js";
import type {
  ActorType,
  HandoffInput,
  HandoffResult,
  MemoryRecord,
  RememberInput,
  RememberResult,
  Space,
  TrustTier,
  WriteFileInput,
  WriteFileResult
} from "./types.js";
import { validateVaultFilePath, type VaultManager } from "./vault.js";

const ISO_DATE_PREFIX = /^(\s*[-*#]*\s*)?\d{4}-\d{2}-\d{2}\b/;

export function formatDatedDecisionEntry(content: string, isoDate: string): string {
  const trimmed = content.trim();
  if (ISO_DATE_PREFIX.test(trimmed)) {
    return trimmed.startsWith("-") || trimmed.startsWith("#")
      ? trimmed
      : `- ${trimmed}`;
  }
  return `- **${isoDate}:** ${trimmed}`;
}

export class PolicyEngine {
  constructor(
    private readonly db: StorageAdapter,
    private readonly vault: VaultManager
  ) {}

  public remember(space: Space, input: RememberInput): RememberResult {
    return this.db.transaction(() => {
      const now = new Date().toISOString();
      const actorType: ActorType = input.actor_type ?? "agent";
      const actorRef = input.actor_ref ?? "mcp-agent";
      let trustTier: TrustTier =
        input.trust_tier ?? (actorType === "owner" ? "T0" : "T1");

      // Non-owner callers cannot claim T0 trust
      if (actorType !== "owner" && trustTier === "T0") {
        trustTier = "T1";
      }

      let finalContent = input.content.trim();
      let quarantined = false;
      let quarantineFlags: string[] = [];

      if (!finalContent) {
        throw new PolicyError("empty_content", "Memory content cannot be empty.", 400);
      }

      // T3 Untrusted Input: 4-layer IngestGuard screening + quoted-only storage
      if (trustTier === "T3") {
        const screened = screenUntrustedInput(finalContent);
        finalContent = screened.quoted;
        quarantined = screened.quarantined;
        quarantineFlags = screened.flags;
      }

      // L4 Rule: `fact` category is T0 Owner-only; agent writes divert to `pending_review`
      const isDirectFactAllowed =
        actorType === "owner" && trustTier === "T0";

      let status: MemoryRecord["status"] = "active";
      if (input.category === "fact" && !isDirectFactAllowed) {
        status = "pending_review";
      }

      const eventId = `evt_${randomUUID()}`;
      const memoryId = `mem_${randomUUID()}`;

      this.db.appendEvent({
        id: eventId,
        space_id: space.id,
        kind: "capture",
        actor_type: actorType,
        actor_ref: actorRef,
        trust_tier: trustTier,
        payload_json: JSON.stringify({
          category: input.category,
          content: finalContent,
          status,
          quarantined,
          quarantine_flags: quarantineFlags
        }),
        source_quote: input.source_quote ?? null,
        created_at: now
      });

      this.db.insertMemory({
        id: memoryId,
        space_id: space.id,
        category: input.category,
        content: finalContent,
        trust_tier: trustTier,
        status,
        origin_event_id: eventId,
        valid_from: now,
        valid_to: null,
        recorded_at: now
      });

      // If owner directly wrote a T0 fact, append it to FACTS.md as well
      if (input.category === "fact" && isDirectFactAllowed) {
        this.appendFactToVaultFile(space.slug, finalContent);
      }

      // If a decision was recorded via remember (and not T3), append to DECISIONS.md
      if (input.category === "decision" && trustTier !== "T3") {
        const isoDate = now.slice(0, 10);
        const dated = formatDatedDecisionEntry(finalContent, isoDate);
        const existing = this.vault.readFileIfExists(space.slug, "DECISIONS.md");
        const base = existing ? existing.content.trimEnd() : "# Decisions Log (Append-Only)";
        this.vault.writeFileRaw(space.slug, "DECISIONS.md", `${base}\n${dated}\n`);
      }

      return {
        id: memoryId,
        event_id: eventId,
        space_id: space.id,
        status,
        trust_tier: trustTier,
        ...(trustTier === "T3"
          ? { quarantined, quarantine_flags: quarantineFlags }
          : {})
      };
    });
  }

  public writeFile(space: Space, input: WriteFileInput): WriteFileResult {
    return this.db.transaction(() => this.writeFileInTx(space, input));
  }

  private writeFileInTx(space: Space, input: WriteFileInput): WriteFileResult {
    const safePath = validateVaultFilePath(input.path);
    const now = new Date().toISOString();
    const actorType: ActorType = input.actor_type ?? "agent";
    const actorRef = input.actor_ref ?? "mcp-agent";
    let trustTier: TrustTier =
      input.trust_tier ?? (actorType === "owner" ? "T0" : "T1");

    if (actorType !== "owner" && trustTier === "T0") {
      trustTier = "T1";
    }

    // Hard invariant: T3 untrusted content cannot write canonical Markdown files directly
    if (trustTier === "T3") {
      throw new PolicyError(
        "t3_write_forbidden",
        "Untrusted T3 input cannot write directly to vault Markdown files. Use elephant_remember with trust_tier='T3'.",
        403
      );
    }

    // L4 Rule 1: FACTS.md is T0 Owner-only. Any agent write diverts to pending_review.
    if (safePath === "FACTS.md" && !(actorType === "owner" && trustTier === "T0")) {
      const eventId = `evt_${randomUUID()}`;
      const memoryId = `mem_${randomUUID()}`;
      const proposed = input.content.trim();
      if (!proposed) {
        throw new PolicyError("empty_content", "Proposed FACTS.md content cannot be empty.", 400);
      }

      this.db.appendEvent({
        id: eventId,
        space_id: space.id,
        kind: "write",
        actor_type: actorType,
        actor_ref: actorRef,
        trust_tier: trustTier,
        payload_json: JSON.stringify({
          path: safePath,
          mode: input.mode ?? "append",
          proposed_content: proposed,
          diverted_to: "pending_review"
        }),
        source_quote: input.source_quote ?? null,
        created_at: now
      });

      this.db.insertMemory({
        id: memoryId,
        space_id: space.id,
        category: "fact",
        content: proposed,
        trust_tier: trustTier,
        status: "pending_review",
        origin_event_id: eventId,
        valid_from: now,
        valid_to: null,
        recorded_at: now
      });

      return {
        status: "pending_review",
        path: safePath,
        memory_id: memoryId,
        event_id: eventId
      };
    }

    // L4 Rule 2: DECISIONS.md is strictly append-only for ALL callers.
    if (safePath === "DECISIONS.md") {
      if (input.mode !== "append") {
        throw new PolicyError(
          "decisions_append_only",
          "DECISIONS.md is append-only. Set mode='append'; full-file replace is rejected for all callers.",
          403
        );
      }

      const existing = this.vault.readFileIfExists(space.slug, safePath);
      if (
        input.expected_version &&
        existing &&
        existing.version !== input.expected_version
      ) {
        throw new VersionConflictError(
          safePath,
          input.expected_version,
          existing.version
        );
      }

      const isoDate = now.slice(0, 10);
      const datedEntry = formatDatedDecisionEntry(input.content, isoDate);
      const base = existing ? existing.content.trimEnd() : "# Decisions Log (Append-Only)";
      const nextContent = `${base}\n${datedEntry}\n`;
      const written = this.vault.writeFileRaw(space.slug, safePath, nextContent);

      const eventId = `evt_${randomUUID()}`;
      this.db.appendEvent({
        id: eventId,
        space_id: space.id,
        kind: "write",
        actor_type: actorType,
        actor_ref: actorRef,
        trust_tier: trustTier,
        payload_json: JSON.stringify({
          path: safePath,
          mode: "append",
          entry: datedEntry,
          version: written.version
        }),
        source_quote: input.source_quote ?? null,
        created_at: now
      });

      this.db.insertMemory({
        id: `mem_${randomUUID()}`,
        space_id: space.id,
        category: "decision",
        content: datedEntry,
        trust_tier: trustTier,
        status: "active",
        origin_event_id: eventId,
        valid_from: now,
        valid_to: null,
        recorded_at: now
      });

      return {
        status: "written",
        path: safePath,
        version: written.version,
        event_id: eventId
      };
    }

    // L4 Rule 3: IDENTITY.md, VOICE.md, playbooks/*.skill.md (and owner FACTS.md)
    // Optimistic concurrency check on expected_version
    const existing = this.vault.readFileIfExists(space.slug, safePath);
    if (input.expected_version !== undefined) {
      if (!existing) {
        throw new VersionConflictError(safePath, input.expected_version, "missing");
      }
      if (existing.version !== input.expected_version) {
        throw new VersionConflictError(
          safePath,
          input.expected_version,
          existing.version
        );
      }
    }

    const mode = input.mode ?? "replace";
    const nextContent =
      mode === "append" && existing
        ? `${existing.content.trimEnd()}\n${input.content.trim()}\n`
        : input.content;

    const written = this.vault.writeFileRaw(space.slug, safePath, nextContent);
    const eventId = `evt_${randomUUID()}`;

    this.db.appendEvent({
      id: eventId,
      space_id: space.id,
      kind: "write",
      actor_type: actorType,
      actor_ref: actorRef,
      trust_tier: trustTier,
      payload_json: JSON.stringify({
        path: safePath,
        mode,
        version: written.version
      }),
      source_quote: input.source_quote ?? null,
      created_at: now
    });

    return {
      status: "written",
      path: safePath,
      version: written.version,
      event_id: eventId
    };
  }

  public approveMemory(
    memoryId: string,
    reviewer = "owner"
  ): { memory: MemoryRecord; event_id: string } {
    return this.db.transaction(() => {
      const existing = this.db.getMemoryById(memoryId);
      if (!existing) {
        throw new NotFoundError(`Memory "${memoryId}" not found.`);
      }
      if (existing.status !== "pending_review") {
        throw new PolicyError(
          "not_pending_review",
          `Memory "${memoryId}" has status "${existing.status}" and cannot be approved.`,
          409
        );
      }

      const space = this.db.getSpaceById(existing.space_id);
      if (!space) {
        throw new NotFoundError(`Space "${existing.space_id}" not found.`);
      }

      const now = new Date().toISOString();
      const eventId = `evt_${randomUUID()}`;

      this.db.appendEvent({
        id: eventId,
        space_id: space.id,
        kind: "approve",
        actor_type: "owner",
        actor_ref: reviewer,
        trust_tier: "T0",
        payload_json: JSON.stringify({
          approved_memory_id: memoryId,
          category: existing.category,
          content: existing.content
        }),
        source_quote: null,
        created_at: now
      });

      this.db.updateMemoryStatus(memoryId, "active");

      // Approved facts are promoted into FACTS.md
      if (existing.category === "fact") {
        this.appendFactToVaultFile(space.slug, existing.content);
      }

      const updated = this.db.getMemoryById(memoryId)!;
      return { memory: updated, event_id: eventId };
    });
  }

  public rejectMemory(
    memoryId: string,
    reviewer = "owner",
    reason?: string
  ): { memory: MemoryRecord; event_id: string } {
    return this.db.transaction(() => {
      const existing = this.db.getMemoryById(memoryId);
      if (!existing) {
        throw new NotFoundError(`Memory "${memoryId}" not found.`);
      }
      if (existing.status !== "pending_review") {
        throw new PolicyError(
          "not_pending_review",
          `Memory "${memoryId}" has status "${existing.status}" and cannot be rejected.`,
          409
        );
      }

      const now = new Date().toISOString();
      const eventId = `evt_${randomUUID()}`;

      this.db.appendEvent({
        id: eventId,
        space_id: existing.space_id,
        kind: "reject",
        actor_type: "owner",
        actor_ref: reviewer,
        trust_tier: "T0",
        payload_json: JSON.stringify({
          rejected_memory_id: memoryId,
          reason: reason ?? null
        }),
        source_quote: null,
        created_at: now
      });

      this.db.updateMemoryStatus(memoryId, "rejected");

      const updated = this.db.getMemoryById(memoryId)!;
      return { memory: updated, event_id: eventId };
    });
  }

  public handoff(space: Space, input: HandoffInput): HandoffResult {
    return this.db.transaction(() => {
      const now = new Date().toISOString();
      const actorRef = input.actor_ref ?? "agent";
      const payload = {
        summary: input.summary.trim(),
        open_tasks: input.open_tasks.map((t) => t.trim()).filter(Boolean),
        next_files: input.next_files.map((f) => f.trim()).filter(Boolean),
        actor_ref: actorRef,
        created_at: now
      };

      if (!payload.summary) {
        throw new PolicyError("empty_handoff", "Handoff summary cannot be empty.", 400);
      }

      const eventId = `evt_${randomUUID()}`;
      const memoryId = `mem_${randomUUID()}`;

      this.db.appendEvent({
        id: eventId,
        space_id: space.id,
        kind: "handoff",
        actor_type: "agent",
        actor_ref: actorRef,
        trust_tier: "T1",
        payload_json: JSON.stringify(payload),
        source_quote: null,
        created_at: now
      });

      this.db.insertMemory({
        id: memoryId,
        space_id: space.id,
        category: "handoff",
        content: JSON.stringify(payload),
        trust_tier: "T1",
        status: "active",
        origin_event_id: eventId,
        valid_from: now,
        valid_to: null,
        recorded_at: now
      });

      return {
        id: memoryId,
        event_id: eventId,
        space_id: space.id,
        created_at: now
      };
    });
  }

  private appendFactToVaultFile(spaceSlug: string, factContent: string): void {
    const existing = this.vault.readFileIfExists(spaceSlug, "FACTS.md");
    const base = existing
      ? existing.content.trimEnd()
      : "# Verified Facts (Owner-Approved Only)";
    const trimmed = factContent.trim();
    const bullet =
      trimmed.startsWith("-") || trimmed.startsWith("*") || trimmed.startsWith("#")
        ? trimmed
        : `- ${trimmed}`;
    // Avoid duplicating an identical bullet line
    const lines = base.split("\n").map((l) => l.trim());
    if (!lines.includes(bullet.trim())) {
      this.vault.writeFileRaw(spaceSlug, "FACTS.md", `${base}\n${bullet}\n`);
    }
  }
}
