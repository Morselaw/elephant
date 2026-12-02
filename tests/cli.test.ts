import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCli } from "../packages/cli/src/index.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "supremebrain-vault-cli-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("SupremeBrain Vault CLI smoke tests", () => {
  it("runs `supremebrain-vault init --no-ui`, `handoff`, and `compile` cleanly", async () => {
    const dir = makeTempDir();
    const vaultDir = join(dir, "supremebrain-vault");

    const initCode = await runCli(["init", "--dir", vaultDir, "--no-ui"]);
    expect(initCode).toBe(0);
    expect(existsSync(join(vaultDir, "spaces", "personal", "FACTS.md"))).toBe(true);
    expect(existsSync(join(vaultDir, ".supremebrain", "vault.db"))).toBe(true);
    expect(
      existsSync(join(vaultDir, ".supremebrain", "compiled", "personal", "hermes", "MEMORY.md"))
    ).toBe(true);

    const handoffCode = await runCli([
      "handoff",
      "--dir",
      vaultDir,
      "--summary",
      "CLI handoff test",
      "--tasks",
      "Check adapters,Ship v0.1",
      "--files",
      "packages/cli/src/index.ts"
    ]);
    expect(handoffCode).toBe(0);

    const compileCode = await runCli(["compile", "--dir", vaultDir, "--space", "personal"]);
    expect(compileCode).toBe(0);
  });
});
