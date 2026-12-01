import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type {
  CompiledFile,
  CompiledVaultInput,
  ElephantAdapter,
  InstallReport
} from "@supremebrain/elephant-core";

export const HERMES_USER_MAX_CHARS = 1375;
export const HERMES_MEMORY_MAX_CHARS = 2200;

function fitToBudget(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const marker = "\n...[TRUNCATED]";
  if (maxChars <= marker.length) return text.slice(0, maxChars);
  return `${text.slice(0, maxChars - marker.length)}${marker}`;
}

function appendSectionWithinBudget(
  current: string,
  section: string,
  maxChars: number,
  allowPartial = true
): string {
  const trimmed = section.trim();
  if (!trimmed) return current;
  const candidate = `${current}\n\n${trimmed}`;
  if (candidate.length <= maxChars) {
    return candidate;
  }
  if (!allowPartial) return current;
  const remaining = maxChars - current.length - 2;
  if (remaining <= 24) return current;
  return `${current}\n\n${fitToBudget(trimmed, remaining)}`;
}

function buildHermesUserMd(input: CompiledVaultInput): string {
  const header = `<!-- elephant_vault_version=${input.vault_version} space_id=${input.space.id} -->`;
  let out = header;

  // Priority 1: IDENTITY.md (never silently dropped; explicit truncation marker if over budget)
  if (input.files["IDENTITY.md"]) {
    out = appendSectionWithinBudget(out, input.files["IDENTITY.md"], HERMES_USER_MAX_CHARS, true);
  }
  // Priority 2: VOICE.md
  if (input.files["VOICE.md"] && out.length < HERMES_USER_MAX_CHARS - 24) {
    out = appendSectionWithinBudget(out, input.files["VOICE.md"], HERMES_USER_MAX_CHARS, true);
  }

  return fitToBudget(out, HERMES_USER_MAX_CHARS);
}

function buildHermesMemoryMd(input: CompiledVaultInput): string {
  const header = `<!-- elephant_vault_version=${input.vault_version} space_id=${input.space.id} -->`;
  const trustedMemories = input.active_memories.filter((m) => m.trust_tier !== "T3");
  let out = header;

  // Priority 1: Latest Handoff at the very top
  if (input.latest_handoff) {
    const h = input.latest_handoff;
    const lines = [`## Handoff (${h.actor_ref})`, `- ${h.summary}`];
    if (h.open_tasks.length > 0) {
      lines.push(`- Tasks: ${h.open_tasks.join("; ")}`);
    }
    if (h.next_files.length > 0) {
      lines.push(`- Files: ${h.next_files.join(", ")}`);
    }
    out = appendSectionWithinBudget(out, lines.join("\n"), HERMES_MEMORY_MAX_CHARS, true);
  }

  // Priority 2: Approved FACTS.md
  if (input.files["FACTS.md"]) {
    out = appendSectionWithinBudget(out, input.files["FACTS.md"], HERMES_MEMORY_MAX_CHARS, true);
  }

  // Priority 3: DECISIONS.md
  if (input.files["DECISIONS.md"]) {
    out = appendSectionWithinBudget(out, input.files["DECISIONS.md"], HERMES_MEMORY_MAX_CHARS, true);
  }

  // Priority 4: Active preferences
  const prefs = trustedMemories.filter((m) => m.category === "preference");
  if (prefs.length > 0) {
    const block = `## Preferences\n${prefs.map((m) => `- ${m.content}`).join("\n")}`;
    out = appendSectionWithinBudget(out, block, HERMES_MEMORY_MAX_CHARS, true);
  }

  // Priority 5: Episodic notes (truncated first)
  const episodic = trustedMemories.filter((m) => m.category === "episodic");
  if (episodic.length > 0) {
    const block = `## Notes\n${episodic.map((m) => `- ${m.content}`).join("\n")}`;
    out = appendSectionWithinBudget(out, block, HERMES_MEMORY_MAX_CHARS, true);
  }

  return fitToBudget(out, HERMES_MEMORY_MAX_CHARS);
}

export const hermesAdapter: ElephantAdapter = {
  id: "hermes",
  displayName: "Hermes",

  async detect(): Promise<boolean> {
    const home = homedir();
    const localAppData = process.env.LOCALAPPDATA;
    return (
      existsSync(join(home, ".hermes")) ||
      Boolean(localAppData && existsSync(join(localAppData, "hermes")))
    );
  },

  async compile(input: CompiledVaultInput): Promise<CompiledFile[]> {
    const userMd = buildHermesUserMd(input);
    const memoryMd = buildHermesMemoryMd(input);
    return [
      { relativePath: "USER.md", content: userMd },
      { relativePath: "MEMORY.md", content: memoryMd }
    ];
  },

  async install(options): Promise<InstallReport> {
    const targetDir = options.targetDir ?? join(homedir(), ".hermes");
    const userPath = join(targetDir, "USER.md");
    const memoryPath = join(targetDir, "MEMORY.md");
    const files: InstallReport["files"] = [];
    const notes: string[] = [];

    if (options.dryRun) {
      files.push({ targetPath: userPath, action: "skipped" });
      files.push({ targetPath: memoryPath, action: "skipped" });
      notes.push(`Dry run: would write USER.md (<=1,375 chars) and MEMORY.md (<=2,200 chars) to ${targetDir}`);
      return {
        adapterId: "hermes",
        dryRun: true,
        installed: false,
        files,
        notes
      };
    }

    mkdirSync(targetDir, { recursive: true });
    for (const file of options.compiledFiles ?? []) {
      const dest = join(targetDir, file.relativePath);
      const existed = existsSync(dest);
      writeFileSync(dest, file.content, "utf8");
      files.push({ targetPath: dest, action: existed ? "updated" : "created" });
    }
    notes.push("Installed Hermes USER.md and MEMORY.md within strict character budgets.");

    return {
      adapterId: "hermes",
      dryRun: false,
      installed: true,
      files,
      notes
    };
  }
};

export default hermesAdapter;
