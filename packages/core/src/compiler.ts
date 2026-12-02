import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { StorageAdapter } from "./storage.js";
import type {
  CompiledFile,
  CompiledVaultInput,
  HandoffPayload,
  Space,
  VaultAdapter
} from "./types.js";
import type { VaultManager } from "./vault.js";

export function parseHandoffMemory(content: string): HandoffPayload | null {
  try {
    const parsed = JSON.parse(content) as Partial<HandoffPayload>;
    if (typeof parsed.summary === "string") {
      return {
        summary: parsed.summary,
        open_tasks: Array.isArray(parsed.open_tasks)
          ? parsed.open_tasks.filter((x): x is string => typeof x === "string")
          : [],
        next_files: Array.isArray(parsed.next_files)
          ? parsed.next_files.filter((x): x is string => typeof x === "string")
          : [],
        actor_ref: typeof parsed.actor_ref === "string" ? parsed.actor_ref : "agent",
        created_at: typeof parsed.created_at === "string" ? parsed.created_at : ""
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Deterministic version hash of L1 space state (Markdown files + non-T3 active memories + latest handoff).
 */
export function computeVaultVersion(input: Omit<CompiledVaultInput, "vault_version">): string {
  const hash = createHash("sha256");
  hash.update(`space:${input.space.id}:${input.space.slug}\n`);

  const sortedFileKeys = Object.keys(input.files).sort();
  for (const key of sortedFileKeys) {
    hash.update(`file:${key}\n${input.files[key] ?? ""}\n`);
  }

  const sortedPlaybooks = [...input.playbooks].sort((a, b) =>
    a.path.localeCompare(b.path)
  );
  for (const pb of sortedPlaybooks) {
    hash.update(`playbook:${pb.path}\n${pb.content}\n`);
  }

  for (const mem of input.active_memories) {
    if (mem.trust_tier === "T3") continue;
    hash.update(
      `mem:${mem.id}:${mem.category}:${mem.trust_tier}:${mem.content}\n`
    );
  }

  if (input.latest_handoff) {
    hash.update(`handoff:${JSON.stringify(input.latest_handoff)}\n`);
  }

  return hash.digest("hex").slice(0, 16);
}

/**
 * Non-destructive merge into a managed marker block.
 * Never clobbers user content outside the start/end markers.
 */
export function mergeManagedBlock(
  existingContent: string | null,
  blockContent: string,
  startMarker = "<!-- SUPREMEBRAIN-VAULT:START -->",
  endMarker = "<!-- SUPREMEBRAIN-VAULT:END -->"
): string {
  const wrapped = `${startMarker}\n${blockContent.trimEnd()}\n${endMarker}`;
  if (!existingContent || existingContent.trim().length === 0) {
    return `${wrapped}\n`;
  }

  const normalized = existingContent.replace(/\r\n/g, "\n");
  const startIdx = normalized.indexOf(startMarker);
  const endIdx = normalized.indexOf(endMarker);

  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const before = normalized.slice(0, startIdx);
    const after = normalized.slice(endIdx + endMarker.length);
    return `${before}${wrapped}${after}`;
  }

  return `${normalized.trimEnd()}\n\n${wrapped}\n`;
}

export class PushCompiler {
  constructor(
    private readonly db: StorageAdapter,
    private readonly vault: VaultManager
  ) {}

  /**
   * Builds a strictly T3-free CompiledVaultInput from L1 (Markdown files + non-T3 active memories).
   */
  public buildInput(space: Space): CompiledVaultInput {
    const vaultFiles = this.vault.listFiles(space.slug);
    const files: Record<string, string> = {};
    const playbooks: Array<{ path: string; content: string }> = [];

    for (const vf of vaultFiles) {
      if (vf.path.startsWith("playbooks/")) {
        playbooks.push({ path: vf.path, content: vf.content });
      } else {
        files[vf.path] = vf.content;
      }
    }

    // HARD INVARIANT (E-03): Exclude T3 at the SQL query layer AND defensively in TypeScript.
    const activeMemories = this.db
      .listMemories(space.id, {
        status: "active",
        excludeT3: true,
        limit: 500
      })
      .filter((m) => m.trust_tier !== "T3");

    const latestHandoffRow = this.db.getLatestHandoffMemory(space.id);
    const latestHandoff =
      latestHandoffRow && latestHandoffRow.trust_tier !== "T3"
        ? parseHandoffMemory(latestHandoffRow.content)
        : null;

    const base = {
      space,
      files,
      playbooks,
      active_memories: activeMemories.filter((m) => m.category !== "handoff"),
      latest_handoff: latestHandoff
    };

    const vault_version = computeVaultVersion(base);
    return {
      ...base,
      vault_version
    };
  }

  public async compileWithAdapters(
    space: Space,
    adapters: VaultAdapter[],
    options?: { writeOutDir?: string }
  ): Promise<{
    vault_version: string;
    space_id: string;
    artifacts: Record<string, CompiledFile[]>;
  }> {
    const input = this.buildInput(space);
    const artifacts: Record<string, CompiledFile[]> = {};

    for (const adapter of adapters) {
      const compiled = await adapter.compile(input);
      artifacts[adapter.id] = compiled;

      if (options?.writeOutDir) {
        const adapterOutDir = join(options.writeOutDir, space.slug, adapter.id);
        for (const file of compiled) {
          const dest = join(adapterOutDir, file.relativePath);
          mkdirSync(dirname(dest), { recursive: true });
          writeFileSync(dest, file.content, "utf8");
        }
      }
    }

    return {
      vault_version: input.vault_version,
      space_id: space.id,
      artifacts
    };
  }
}
