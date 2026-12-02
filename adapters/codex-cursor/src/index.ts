import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  mergeManagedBlock,
  type CompiledFile,
  type CompiledVaultInput,
  type InstallReport,
  type VaultAdapter
} from "@supremebrain/vault-core";

export const CODEX_CURSOR_MAX_TOKENS = 2000;
const CHARS_PER_TOKEN = 4;
const CODEX_CURSOR_MAX_CHARS = CODEX_CURSOR_MAX_TOKENS * CHARS_PER_TOKEN; // 8,000 chars

const START_MARKER = "<!-- SUPREMEBRAIN-VAULT:START -->";
const END_MARKER = "<!-- SUPREMEBRAIN-VAULT:END -->";

function truncateWithMarker(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const marker = "\n...[TRUNCATED_TO_BUDGET]";
  if (maxChars <= marker.length) return text.slice(0, maxChars);
  return `${text.slice(0, maxChars - marker.length)}${marker}`;
}

function buildAgentsBlock(input: CompiledVaultInput): string {
  const header = `<!-- supremebrain_vault_version=${input.vault_version} space_id=${input.space.id} space_slug=${input.space.slug} -->`;
  const trustedMemories = input.active_memories.filter((m) => m.trust_tier !== "T3");

  const required: string[] = [header, "# SupremeBrain Vault Shared Memory"];

  if (input.latest_handoff) {
    const h = input.latest_handoff;
    const lines = [
      "## Latest Handoff",
      `- From: ${h.actor_ref}`,
      `- Summary: ${h.summary}`
    ];
    if (h.open_tasks.length > 0) {
      lines.push(`- Open Tasks: ${h.open_tasks.join("; ")}`);
    }
    if (h.next_files.length > 0) {
      lines.push(`- Next Files: ${h.next_files.join(", ")}`);
    }
    required.push(lines.join("\n"));
  }

  if (input.files["IDENTITY.md"]) {
    required.push(input.files["IDENTITY.md"].trim());
  }
  if (input.files["FACTS.md"]) {
    required.push(input.files["FACTS.md"].trim());
  }

  const optional: string[] = [];
  if (input.files["VOICE.md"]) {
    optional.push(input.files["VOICE.md"].trim());
  }
  if (input.files["DECISIONS.md"]) {
    optional.push(input.files["DECISIONS.md"].trim());
  }
  const prefs = trustedMemories.filter((m) => m.category === "preference");
  if (prefs.length > 0) {
    optional.push(
      `## Preferences\n${prefs.map((m) => `- ${m.content}`).join("\n")}`
    );
  }
  const episodic = trustedMemories.filter((m) => m.category === "episodic");
  if (episodic.length > 0) {
    optional.push(
      `## Recent Notes\n${episodic.map((m) => `- ${m.content}`).join("\n")}`
    );
  }

  let body = required.join("\n\n");
  for (const sec of optional) {
    const next = `${body}\n\n${sec}`;
    if (next.length <= CODEX_CURSOR_MAX_CHARS) {
      body = next;
    } else {
      const rem = CODEX_CURSOR_MAX_CHARS - body.length - 2;
      if (rem > 64) {
        body = `${body}\n\n${truncateWithMarker(sec, rem)}`;
      }
      break;
    }
  }

  return truncateWithMarker(body, CODEX_CURSOR_MAX_CHARS);
}

function buildSkillFile(input: CompiledVaultInput): string {
  return [
    "---",
    "name: supremebrain-vault",
    "description: Recall and update shared SupremeBrain Vault memory via MCP.",
    "---",
    "",
    `<!-- supremebrain_vault_version=${input.vault_version} space_id=${input.space.id} space_slug=${input.space.slug} -->`,
    "",
    `# SupremeBrain Vault Memory (${input.space.slug})`,
    "",
    "Use SupremeBrain Vault MCP tools (`vault_status`, `vault_recall`, `vault_remember`, `vault_read_file`, `vault_write_file`, `vault_handoff`) to stay in sync across agents.",
    ""
  ].join("\n");
}

export const codexCursorAdapter: VaultAdapter = {
  id: "codex-cursor",
  displayName: "Codex / Cursor / Gemini CLI",

  async detect(): Promise<boolean> {
    const home = homedir();
    return (
      existsSync(join(home, ".cursor")) ||
      existsSync(join(home, ".codex")) ||
      existsSync(join(home, ".gemini")) ||
      existsSync(join(process.cwd(), ".agents"))
    );
  },

  async compile(input: CompiledVaultInput): Promise<CompiledFile[]> {
    const block = buildAgentsBlock(input);
    return [
      {
        relativePath: "AGENTS.md",
        content: mergeManagedBlock(null, block, START_MARKER, END_MARKER),
        managedMarkers: { start: START_MARKER, end: END_MARKER }
      },
      {
        relativePath: ".agents/skills/supremebrain-vault/SKILL.md",
        content: buildSkillFile(input)
      }
    ];
  },

  async install(options): Promise<InstallReport> {
    const targetDir = options.targetDir ?? process.cwd();
    const agentsPath = join(targetDir, "AGENTS.md");
    const skillPath = join(targetDir, ".agents", "skills", "supremebrain-vault", "SKILL.md");
    const files: InstallReport["files"] = [];
    const notes: string[] = [];

    if (options.dryRun) {
      files.push({ targetPath: agentsPath, action: "skipped" });
      files.push({ targetPath: skillPath, action: "skipped" });
      notes.push(`Dry run: would merge managed block into ${agentsPath} and write ${skillPath}.`);
      return {
        adapterId: "codex-cursor",
        dryRun: true,
        installed: false,
        files,
        notes
      };
    }

    const compiledAgents = options.compiledFiles?.find((f) => f.relativePath === "AGENTS.md");
    const compiledSkill = options.compiledFiles?.find(
      (f) => f.relativePath === ".agents/skills/supremebrain-vault/SKILL.md"
    );

    if (compiledAgents) {
      const existed = existsSync(agentsPath);
      const existing = existed ? readFileSync(agentsPath, "utf8") : null;
      const inner = compiledAgents.content
        .replace(START_MARKER, "")
        .replace(END_MARKER, "")
        .trim();
      const merged = mergeManagedBlock(existing, inner, START_MARKER, END_MARKER);
      writeFileSync(agentsPath, merged, "utf8");
      files.push({ targetPath: agentsPath, action: existed ? "updated" : "created" });
    }

    if (compiledSkill) {
      mkdirSync(join(targetDir, ".agents", "skills", "supremebrain-vault"), { recursive: true });
      const existed = existsSync(skillPath);
      writeFileSync(skillPath, compiledSkill.content, "utf8");
      files.push({ targetPath: skillPath, action: existed ? "updated" : "created" });
    }

    notes.push("Updated AGENTS.md managed block without clobbering user content.");
    return {
      adapterId: "codex-cursor",
      dryRun: false,
      installed: true,
      files,
      notes
    };
  }
};

export default codexCursorAdapter;
