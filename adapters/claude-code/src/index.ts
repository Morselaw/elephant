import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type {
  CompiledFile,
  CompiledVaultInput,
  InstallReport,
  VaultAdapter
} from "@supremebrain/vault-core";

export const CLAUDE_MAX_TOKENS = 3000;
const CHARS_PER_TOKEN = 4;
const CLAUDE_MAX_CHARS = CLAUDE_MAX_TOKENS * CHARS_PER_TOKEN; // 12,000 chars

function truncateWithMarker(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const marker = "\n...[TRUNCATED_TO_BUDGET]";
  if (maxChars <= marker.length) return text.slice(0, maxChars);
  return `${text.slice(0, maxChars - marker.length)}${marker}`;
}

function buildContextMarkdown(input: CompiledVaultInput): string {
  const header = `<!-- supremebrain_vault_version=${input.vault_version} space_id=${input.space.id} space_slug=${input.space.slug} -->`;
  const trustedMemories = input.active_memories.filter((m) => m.trust_tier !== "T3");

  const requiredSections: string[] = [header];

  // Latest handoff goes at the very top (SPEC §6 #5)
  if (input.latest_handoff) {
    const h = input.latest_handoff;
    const lines = [
      "## Latest Cross-Agent Handoff",
      `- From: ${h.actor_ref}`,
      `- Summary: ${h.summary}`
    ];
    if (h.open_tasks.length > 0) {
      lines.push(`- Open Tasks:\n${h.open_tasks.map((t) => `  - ${t}`).join("\n")}`);
    }
    if (h.next_files.length > 0) {
      lines.push(`- Next Files: ${h.next_files.join(", ")}`);
    }
    requiredSections.push(lines.join("\n"));
  }

  if (input.files["IDENTITY.md"]) {
    requiredSections.push(input.files["IDENTITY.md"].trim());
  }
  if (input.files["FACTS.md"]) {
    requiredSections.push(input.files["FACTS.md"].trim());
  }

  const optionalSections: string[] = [];
  if (input.files["VOICE.md"]) {
    optionalSections.push(input.files["VOICE.md"].trim());
  }
  if (input.files["DECISIONS.md"]) {
    optionalSections.push(input.files["DECISIONS.md"].trim());
  }
  if (input.playbooks.length > 0) {
    optionalSections.push(
      `## Playbooks\n${input.playbooks.map((p) => `### ${p.path}\n${p.content.trim()}`).join("\n\n")}`
    );
  }

  const prefs = trustedMemories.filter((m) => m.category === "preference");
  if (prefs.length > 0) {
    optionalSections.push(
      `## Active Preferences\n${prefs.map((m) => `- [${m.trust_tier}] ${m.content}`).join("\n")}`
    );
  }

  // Episodic notes are lowest priority (truncated first)
  const episodic = trustedMemories.filter((m) => m.category === "episodic");
  if (episodic.length > 0) {
    optionalSections.push(
      `## Recent Episodic Notes\n${episodic.map((m) => `- [${m.trust_tier}] ${m.content}`).join("\n")}`
    );
  }

  let output = requiredSections.join("\n\n");
  for (const section of optionalSections) {
    const candidate = `${output}\n\n${section}`;
    if (candidate.length <= CLAUDE_MAX_CHARS) {
      output = candidate;
    } else {
      const remaining = CLAUDE_MAX_CHARS - output.length - 2;
      if (remaining > 80) {
        output = `${output}\n\n${truncateWithMarker(section, remaining)}`;
      }
      break;
    }
  }

  return truncateWithMarker(output, CLAUDE_MAX_CHARS);
}

export const claudeCodeAdapter: VaultAdapter = {
  id: "claude-code",
  displayName: "Claude Code",

  async detect(): Promise<boolean> {
    const configDir = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude");
    return existsSync(configDir);
  },

  async compile(input: CompiledVaultInput): Promise<CompiledFile[]> {
    const additionalContext = buildContextMarkdown(input);
    const hookPayload = {
      supremebrain_vault_version: input.vault_version,
      space_id: input.space.id,
      space_slug: input.space.slug,
      hookSpecificOutput: {
        hookEventName: "SessionStart",
        additionalContext
      }
    };

    return [
      {
        relativePath: "session-start.json",
        content: `${JSON.stringify(hookPayload, null, 2)}\n`
      },
      {
        relativePath: "context.md",
        content: `${additionalContext}\n`
      }
    ];
  },

  async install(options): Promise<InstallReport> {
    const targetDir = options.targetDir ?? join(homedir(), ".claude");
    const settingsPath = join(targetDir, "settings.json");
    const files: InstallReport["files"] = [];
    const notes: string[] = [];

    const vaultArg = options.vaultDir ? ` --dir "${options.vaultDir}"` : "";
    const spaceArg = options.spaceSlug ? ` --space "${options.spaceSlug}"` : "";
    const hookCommand = `npx @supremebrain/vault compile${vaultArg}${spaceArg} --stdout claude-code`;

    if (options.dryRun) {
      files.push({ targetPath: settingsPath, action: "skipped" });
      notes.push(`Dry run: would register SessionStart hook (${hookCommand}) and MCP server in ${settingsPath}`);
      return {
        adapterId: "claude-code",
        dryRun: true,
        installed: false,
        files,
        notes
      };
    }

    mkdirSync(targetDir, { recursive: true });
    let existing: Record<string, unknown> = {};
    let existed = false;
    if (existsSync(settingsPath)) {
      existed = true;
      try {
        existing = JSON.parse(readFileSync(settingsPath, "utf8")) as Record<string, unknown>;
      } catch {
        existing = {};
      }
    }

    const hooks = (existing.hooks as Record<string, unknown> | undefined) ?? {};
    hooks.SessionStart = [
      {
        matcher: "",
        hooks: [{ type: "command", command: hookCommand }]
      }
    ];
    existing.hooks = hooks;

    const mcpServers = (existing.mcpServers as Record<string, unknown> | undefined) ?? {};
    mcpServers["supremebrain-vault"] = {
      command: "npx",
      args: [
        "@supremebrain/vault",
        "mcp",
        ...(options.vaultDir ? ["--dir", options.vaultDir] : [])
      ]
    };
    existing.mcpServers = mcpServers;

    writeFileSync(settingsPath, `${JSON.stringify(existing, null, 2)}\n`, "utf8");
    files.push({ targetPath: settingsPath, action: existed ? "updated" : "created" });
    notes.push("Registered Claude Code SessionStart hook and SupremeBrain Vault MCP server.");

    return {
      adapterId: "claude-code",
      dryRun: false,
      installed: true,
      files,
      notes
    };
  }
};

export default claudeCodeAdapter;
