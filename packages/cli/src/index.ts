import { resolve } from "node:path";
import { claudeCodeAdapter } from "@supremebrain/vault-adapter-claude-code";
import { codexCursorAdapter } from "@supremebrain/vault-adapter-codex-cursor";
import { hermesAdapter } from "@supremebrain/vault-adapter-hermes";
import {
  VaultEngine,
  type SpaceKind,
  type VaultAdapter
} from "@supremebrain/vault-core";
import { startVaultMcpStdio } from "@supremebrain/vault-mcp";
import { startReviewUiServer } from "@supremebrain/vault-ui";

export const CORE_ADAPTERS: VaultAdapter[] = [
  claudeCodeAdapter,
  codexCursorAdapter,
  hermesAdapter
];

interface ParsedArgs {
  command: string;
  flags: Record<string, string | boolean>;
  positionals: string[];
}

export function parseArgs(argv: string[]): ParsedArgs {
  const command = argv[0] && !argv[0].startsWith("-") ? argv[0] : "help";
  const rest = command === "help" && argv[0]?.startsWith("-") ? argv : argv.slice(1);
  const flags: Record<string, string | boolean> = {};
  const positionals: string[] = [];

  for (let i = 0; i < rest.length; i++) {
    const token = rest[i]!;
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = rest[i + 1];
      if (next && !next.startsWith("--")) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else {
      positionals.push(token);
    }
  }

  return { command, flags, positionals };
}

function flagString(flags: Record<string, string | boolean>, key: string, fallback: string): string {
  const v = flags[key];
  return typeof v === "string" ? v : fallback;
}

function flagBool(flags: Record<string, string | boolean>, key: string): boolean {
  return flags[key] === true || flags[key] === "true";
}

function printHelp(): void {
  console.log(`SupremeBrain Vault v0.1 — Git + Firewall for Agent Memory

Usage:
  supremebrain-vault init [--dir ./supremebrain-vault] [--space personal] [--port 4141] [--no-ui]
  supremebrain-vault compile [--dir ./supremebrain-vault] [--space personal] [--out <dir>] [--stdout <adapter>] [--rebuild-fts]
  supremebrain-vault sync [--dir ./supremebrain-vault] [--space personal] [--dry-run]
  supremebrain-vault handoff --summary "..." [--tasks "a,b"] [--files "x.ts,y.ts"] [--space personal] [--actor cli]
  supremebrain-vault review [--dir ./supremebrain-vault] [--port 4141]
  supremebrain-vault mcp [--dir ./supremebrain-vault]
`);
}

export async function runCli(argv: string[]): Promise<number> {
  const { command, flags } = parseArgs(argv);

  if (command === "help" || flagBool(flags, "help")) {
    printHelp();
    return 0;
  }

  const vaultDir = resolve(flagString(flags, "dir", "./supremebrain-vault"));
  const spaceSlug = flagString(flags, "space", "personal");
  const spaceKind = flagString(flags, "kind", "personal") as SpaceKind;

  if (command === "init") {
    const engine = new VaultEngine({ vaultDir });
    const space = engine.initSpace(spaceSlug, spaceKind);

    const detected: string[] = [];
    for (const adapter of CORE_ADAPTERS) {
      if (await adapter.detect()) {
        detected.push(adapter.id);
      }
    }

    const compiled = await engine.compile(space.slug, CORE_ADAPTERS, { rebuildFts: true });

    console.log(`Initialized SupremeBrain Vault at ${vaultDir}`);
    console.log(`  Space: ${space.slug} (${space.id})`);
    console.log(`  Vault version: ${compiled.vault_version}`);
    console.log(
      `  Detected agents: ${detected.length > 0 ? detected.join(", ") : "none detected (all 3 adapters compiled)"}`
    );

    if (flagBool(flags, "no-ui")) {
      engine.close();
      return 0;
    }

    const port = Number(flagString(flags, "port", "4141"));
    const ui = await startReviewUiServer({
      engine,
      adapters: CORE_ADAPTERS,
      port
    });
    console.log(`  Review Queue UI: ${ui.url}`);
    console.log(`Press Ctrl+C to stop.`);

    process.on("SIGINT", async () => {
      await ui.close();
      engine.close();
      process.exit(0);
    });
    return 0;
  }

  if (command === "compile") {
    const engine = new VaultEngine({ vaultDir });
    engine.initSpace(spaceSlug, spaceKind);
    const outDir = typeof flags.out === "string" ? resolve(flags.out) : undefined;
    const rebuildFts = flagBool(flags, "rebuild-fts") || true;

    const result = await engine.compile(spaceSlug, CORE_ADAPTERS, {
      writeOutDir: outDir,
      rebuildFts
    });

    const stdoutAdapter = typeof flags.stdout === "string" ? flags.stdout : undefined;
    if (stdoutAdapter) {
      const files = result.artifacts[stdoutAdapter];
      if (!files || files.length === 0) {
        console.error(`Unknown adapter "${stdoutAdapter}". Available: ${CORE_ADAPTERS.map((a) => a.id).join(", ")}`);
        engine.close();
        return 1;
      }
      process.stdout.write(files[0]!.content);
    } else {
      console.log(
        `Compiled space "${spaceSlug}" (vault_version=${result.vault_version}) for ${Object.keys(result.artifacts).join(", ")}`
      );
    }
    engine.close();
    return 0;
  }

  if (command === "sync") {
    const engine = new VaultEngine({ vaultDir });
    engine.initSpace(spaceSlug, spaceKind);
    const dryRun = flagBool(flags, "dry-run");
    const compiled = await engine.compile(spaceSlug, CORE_ADAPTERS, { rebuildFts: true });

    for (const adapter of CORE_ADAPTERS) {
      const present = await adapter.detect();
      if (!present && !dryRun) {
        continue;
      }
      const report = await adapter.install({
        dryRun,
        compiledFiles: compiled.artifacts[adapter.id],
        vaultDir,
        spaceSlug
      });
      console.log(`[${adapter.id}] ${report.notes.join(" ")}`);
    }
    engine.close();
    return 0;
  }

  if (command === "handoff") {
    const summary = flagString(flags, "summary", "");
    if (!summary) {
      console.error("Missing required --summary flag.");
      return 1;
    }
    const openTasks = flagString(flags, "tasks", "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const nextFiles = flagString(flags, "files", "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const actorRef = flagString(flags, "actor", "cli");

    const engine = new VaultEngine({ vaultDir });
    engine.initSpace(spaceSlug, spaceKind);
    const res = engine.handoff({
      space: spaceSlug,
      summary,
      open_tasks: openTasks,
      next_files: nextFiles,
      actor_ref: actorRef
    });
    const compiled = await engine.compile(spaceSlug, CORE_ADAPTERS);
    console.log(`Handoff recorded (${res.id}) and compiled (vault_version=${compiled.vault_version}).`);
    engine.close();
    return 0;
  }

  if (command === "review") {
    const engine = new VaultEngine({ vaultDir });
    engine.initSpace(spaceSlug, spaceKind);
    const port = Number(flagString(flags, "port", "4141"));
    const ui = await startReviewUiServer({
      engine,
      adapters: CORE_ADAPTERS,
      port
    });
    console.log(`SupremeBrain Vault Review Queue UI listening at ${ui.url}`);
    process.on("SIGINT", async () => {
      await ui.close();
      engine.close();
      process.exit(0);
    });
    return 0;
  }

  if (command === "mcp") {
    const engine = new VaultEngine({ vaultDir });
    engine.initSpace(spaceSlug, spaceKind);
    await startVaultMcpStdio(engine);
    return 0;
  }

  console.error(`Unknown command: "${command}"`);
  printHelp();
  return 1;
}
