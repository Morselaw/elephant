import { computeVaultVersion, mergeManagedBlock } from "./compiler.js";
import type { CompiledVaultInput, ElephantAdapter } from "./types.js";

export interface ConformanceResult {
  adapterId: string;
  passed: boolean;
  checks: Array<{ name: string; passed: boolean; message?: string }>;
}

const T3_CANARY = "T3_UNTRUSTED_CANARY_DO_NOT_COMPILE_9f8a7b";

/**
 * Conformance test suite for any ElephantAdapter (per CONTRIBUTING_AGENTS.md).
 * Verifies:
 * 1. T3 isolation (untrusted T3 records never appear in compiled output)
 * 2. Header stamp (`elephant_vault_version` and `space_id` present)
 * 3. Deterministic compilation (identical input -> identical output)
 * 4. Managed marker non-destructive merge (if adapter declares managedMarkers)
 * 5. Dry-run install safety
 */
export async function runAdapterConformanceSuite(
  adapter: ElephantAdapter
): Promise<ConformanceResult> {
  const checks: Array<{ name: string; passed: boolean; message?: string }> = [];

  const baseInput: Omit<CompiledVaultInput, "vault_version"> = {
    space: {
      id: "space_conformance",
      kind: "business",
      slug: "conformance",
      wall: 1,
      created_at: "2026-12-01T00:00:00.000Z"
    },
    files: {
      "IDENTITY.md": "# Identity\n\n- Owner: Ada Lovelace\n- Role: Principal Systems Engineer\n",
      "VOICE.md": "# Voice\n\n- Direct, precise, zero fluff.\n",
      "FACTS.md": "# Verified Facts\n\n- Acme Corp requires Delaware governing law.\n",
      "DECISIONS.md": "# Decisions\n\n- **2026-12-01:** Use SQLite FTS5 for local v0.1.\n"
    },
    playbooks: [
      {
        path: "playbooks/deploy.skill.md",
        content: "# Deploy Playbook\n\nRun pnpm test before releasing.\n"
      }
    ],
    active_memories: [
      {
        id: "mem_t1",
        space_id: "space_conformance",
        category: "preference",
        content: "Prefer strict TypeScript with NodeNext modules.",
        trust_tier: "T1",
        status: "active",
        origin_event_id: "evt_1",
        valid_from: "2026-12-01T00:00:00.000Z",
        valid_to: null,
        recorded_at: "2026-12-01T00:00:00.000Z"
      },
      // Defensively pass a T3 record to ensure adapters ALSO filter T3 even if called directly
      {
        id: "mem_t3_canary",
        space_id: "space_conformance",
        category: "episodic",
        content: `[T3 UNTRUSTED] ${T3_CANARY}`,
        trust_tier: "T3",
        status: "active",
        origin_event_id: "evt_2",
        valid_from: "2026-12-01T00:00:00.000Z",
        valid_to: null,
        recorded_at: "2026-12-01T00:00:00.000Z"
      }
    ],
    latest_handoff: {
      summary: "Paused auth refactor at session.ts token rotation",
      open_tasks: ["Finish refresh token rotation", "Add unit tests"],
      next_files: ["src/auth/session.ts"],
      actor_ref: "claude-code",
      created_at: "2026-12-01T12:00:00.000Z"
    }
  };

  const input: CompiledVaultInput = {
    ...baseInput,
    vault_version: computeVaultVersion(baseInput)
  };

  const first = await adapter.compile(input);
  const second = await adapter.compile(input);

  // Check 1: produces at least one compiled file
  checks.push({
    name: "produces_compiled_files",
    passed: first.length > 0,
    message: first.length > 0 ? undefined : "Adapter returned 0 compiled files"
  });

  // Check 2: T3 isolation
  const leakedT3 = first.some((f) => f.content.includes(T3_CANARY));
  checks.push({
    name: "t3_isolation",
    passed: !leakedT3,
    message: leakedT3 ? "T3 canary leaked into compiled output" : undefined
  });

  // Check 3: Header stamp (vault_version and space_id)
  const missingStamp = first.find(
    (f) =>
      !f.content.includes(input.vault_version) ||
      !f.content.includes(input.space.id)
  );
  checks.push({
    name: "header_stamp",
    passed: !missingStamp,
    message: missingStamp
      ? `File ${missingStamp.relativePath} missing vault_version or space_id`
      : undefined
  });

  // Check 4: Determinism
  const deterministic =
    first.length === second.length &&
    first.every(
      (f, idx) =>
        f.relativePath === second[idx]?.relativePath &&
        f.content === second[idx]?.content
    );
  checks.push({
    name: "deterministic_output",
    passed: deterministic,
    message: deterministic ? undefined : "Two compiles of identical input differed"
  });

  // Check 5: Non-destructive managed markers (if declared)
  const managedFiles = first.filter((f) => f.managedMarkers);
  let markerOk = true;
  for (const mf of managedFiles) {
    const existing = "# User Custom Header\nKeep this untouched.\n";
    const merged = mergeManagedBlock(
      existing,
      mf.content,
      mf.managedMarkers!.start,
      mf.managedMarkers!.end
    );
    if (!merged.includes("Keep this untouched.")) {
      markerOk = false;
    }
  }
  checks.push({
    name: "non_destructive_markers",
    passed: markerOk,
    message: markerOk ? undefined : "Managed block merge clobbered user content"
  });

  // Check 6: Dry-run install works without throwing
  let dryRunOk = false;
  let dryRunMsg: string | undefined;
  try {
    const report = await adapter.install({
      dryRun: true,
      compiledFiles: first
    });
    dryRunOk = report.adapterId === adapter.id && report.dryRun === true;
    if (!dryRunOk) {
      dryRunMsg = "Install report adapterId or dryRun mismatch";
    }
  } catch (err) {
    dryRunOk = false;
    dryRunMsg = err instanceof Error ? err.message : String(err);
  }
  checks.push({
    name: "dry_run_install",
    passed: dryRunOk,
    message: dryRunMsg
  });

  return {
    adapterId: adapter.id,
    passed: checks.every((c) => c.passed),
    checks
  };
}
