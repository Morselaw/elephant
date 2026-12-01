import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { ElephantEngine } from "@supremebrain/elephant-core";
import { createElephantMcpServer } from "./index.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "elephant-mcp-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("MCP 5-tool server", () => {
  it("exposes all MCP tools and enforces L4 policy over MCP protocol", async () => {
    const dir = makeTempDir();
    const engine = new ElephantEngine({ vaultDir: dir });
    engine.initSpace("personal", "personal");

    const server = createElephantMcpServer(engine);
    const client = new Client({ name: "test-client", version: "0.1.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport)
    ]);

    try {
      const tools = await client.listTools();
      const toolNames = tools.tools.map((t) => t.name).sort();
      expect(toolNames).toEqual([
        "elephant_handoff",
        "elephant_read_file",
        "elephant_recall",
        "elephant_remember",
        "elephant_status",
        "elephant_write_file"
      ]);

      // Status
      const statusRes = await client.callTool({
        name: "elephant_status",
        arguments: { space: "personal" }
      });
      const statusJson = JSON.parse(
        (statusRes.content as Array<{ text: string }>)[0]!.text
      );
      expect(statusJson.space.slug).toBe("personal");
      expect(statusJson.pending_review_count).toBe(0);

      // Remember a fact -> diverted to pending_review
      const rememberRes = await client.callTool({
        name: "elephant_remember",
        arguments: {
          space: "personal",
          category: "fact",
          content: "Production region is us-east-1.",
          actor_ref: "claude-code"
        }
      });
      const rememberJson = JSON.parse(
        (rememberRes.content as Array<{ text: string }>)[0]!.text
      );
      expect(rememberJson.status).toBe("pending_review");

      // Handoff
      const handoffRes = await client.callTool({
        name: "elephant_handoff",
        arguments: {
          space: "personal",
          summary: "MCP test handoff",
          open_tasks: ["Verify recall"],
          next_files: ["packages/mcp/src/index.ts"],
          actor_ref: "claude-code"
        }
      });
      const handoffJson = JSON.parse(
        (handoffRes.content as Array<{ text: string }>)[0]!.text
      );
      expect(handoffJson.id).toMatch(/^mem_/);

      // Read file + Recall
      const readRes = await client.callTool({
        name: "elephant_read_file",
        arguments: { space: "personal", path: "IDENTITY.md" }
      });
      const readJson = JSON.parse(
        (readRes.content as Array<{ text: string }>)[0]!.text
      );
      expect(readJson.path).toBe("IDENTITY.md");
      expect(readJson.version).toBeTruthy();

      const recallRes = await client.callTool({
        name: "elephant_recall",
        arguments: { space: "personal", query: "MCP test handoff" }
      });
      const recallJson = JSON.parse(
        (recallRes.content as Array<{ text: string }>)[0]!.text
      );
      expect(recallJson.count).toBeGreaterThanOrEqual(1);
    } finally {
      await client.close();
      await server.close();
      engine.close();
    }
  });
});
