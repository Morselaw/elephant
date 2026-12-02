import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  VaultEngine,
  type StorageAdapter
} from "../packages/core/src/index.js";
import { MAX_BODY_BYTES, startReviewUiServer } from "../packages/ui/src/index.js";

const tempDirs: string[] = [];

function createTempVault(): { dir: string; engine: VaultEngine } {
  const dir = mkdtempSync(join(tmpdir(), "supremebrain-vault-hardening-"));
  tempDirs.push(dir);
  const engine = new VaultEngine({ vaultDir: dir });
  return { dir, engine };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("Local MVP Hardening & StorageAdapter", () => {
  it("sets PRAGMA busy_timeout = 5000 and rolls back SQLite transactions on error", () => {
    const { engine } = createTempVault();
    try {
      const adapter: StorageAdapter = engine.db;
      expect(engine.db.getBusyTimeout()).toBe(5000);
      const space = engine.initSpace("personal", "personal");

      expect(() =>
        adapter.transaction(() => {
          adapter.appendEvent({
            id: "evt_rollback_test",
            space_id: space.id,
            kind: "capture",
            actor_type: "owner",
            actor_ref: "test",
            trust_tier: "T0",
            payload_json: "{}",
            source_quote: null,
            created_at: new Date().toISOString()
          });
          throw new Error("Simulated mid-transaction failure");
        })
      ).toThrow("Simulated mid-transaction failure");

      // Event must NOT have been committed
      const events = adapter.listEvents(space.id);
      expect(events.some((e) => e.id === "evt_rollback_test")).toBe(false);
    } finally {
      engine.close();
    }
  });

  it("performs atomic vault file writes leaving zero .tmp files behind", () => {
    const { dir, engine } = createTempVault();
    try {
      engine.initSpace("personal", "personal");
      engine.writeFile({
        space: "personal",
        path: "IDENTITY.md",
        content: "# Identity\n\nAtomic write verified.\n",
        actor_type: "owner",
        trust_tier: "T0"
      });

      const spaceDir = join(dir, "spaces", "personal");
      const files = readdirSync(spaceDir);
      expect(files.some((f) => f.includes(".tmp-"))).toBe(false);
      expect(engine.readFile({ space: "personal", path: "IDENTITY.md" }).content).toContain(
        "Atomic write verified."
      );
    } finally {
      engine.close();
    }
  });

  it("blocks cross-origin POST requests with 403 and oversized payloads with 413 on local UI", async () => {
    const { engine } = createTempVault();
    engine.initSpace("personal", "personal");

    const ui = await startReviewUiServer({ engine, port: 0 });
    try {
      // 0. UI renders SupremeBrain Vault branding & copyright footer without Elephant branding
      const homeRes = await fetch(`${ui.url}/`);
      expect(homeRes.status).toBe(200);
      const html = await homeRes.text();
      expect(html).toContain("SupremeBrain Vault");
      expect(html).toContain("vault.supremebrain.com");
      expect(html).toContain("SupremeBrain.com. All Rights Reserved.");
      expect(html.toLowerCase()).not.toContain("elephant");

      // 1. Cross-origin POST must be blocked with 403 forbidden_origin
      const evilRes = await fetch(`${ui.url}/api/spaces`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://evil-site.example"
        },
        body: JSON.stringify({ slug: "hacked", kind: "personal" })
      });
      expect(evilRes.status).toBe(403);
      const evilBody = (await evilRes.json()) as { error: string };
      expect(evilBody.error).toBe("forbidden_origin");

      // 2. Same-origin localhost POST must succeed
      const okRes = await fetch(`${ui.url}/api/spaces`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: `http://localhost:${ui.port}`
        },
        body: JSON.stringify({ slug: "client/legit", kind: "client" })
      });
      expect(okRes.status).toBe(201);

      // 3. Oversized JSON payload (> 1 MB) must be rejected with 413 payload_too_large
      const oversized = JSON.stringify({
        category: "episodic",
        content: "x".repeat(MAX_BODY_BYTES + 1024)
      });
      const bigRes = await fetch(`${ui.url}/api/spaces/personal/remember`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: `http://localhost:${ui.port}`
        },
        body: oversized
      });
      expect(bigRes.status).toBe(413);
      const bigBody = (await bigRes.json()) as { error: string };
      expect(bigBody.error).toBe("payload_too_large");
    } finally {
      await ui.close();
      engine.close();
    }
  });
});
