import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  ElephantError,
  type ElephantEngine
} from "@supremebrain/elephant-core";
import { z } from "zod";

function jsonResult(data: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(data, null, 2)
      }
    ]
  };
}

function errorResult(err: unknown) {
  if (err instanceof ElephantError) {
    return {
      isError: true,
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({
            error: err.code,
            status: err.statusCode,
            message: err.message
          })
        }
      ]
    };
  }
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: JSON.stringify({
          error: "internal_error",
          message: err instanceof Error ? err.message : String(err)
        })
      }
    ]
  };
}

export function createElephantMcpServer(engine: ElephantEngine): McpServer {
  const server = new McpServer({
    name: "elephant",
    version: "0.1.0"
  });

  // 1. elephant_status
  server.tool(
    "elephant_status",
    "Return active space metadata, vault version, pending review count, and file list.",
    {
      space: z.string().default("personal").describe("Space slug (e.g. 'personal', 'business', 'client/acme')")
    },
    async ({ space }) => {
      try {
        return jsonResult(engine.status(space));
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 2. elephant_recall
  server.tool(
    "elephant_recall",
    "SQL-walled FTS5 search over active memories and canonical Markdown files within a single space.",
    {
      space: z.string().default("personal").describe("Space slug to query (strictly SQL-walled)"),
      query: z.string().min(1).describe("Search query string"),
      min_trust: z
        .enum(["T0", "T1", "T2", "T3"])
        .optional()
        .describe("Minimum trust tier threshold (T0 highest, T3 untrusted)"),
      limit: z.number().int().min(1).max(100).optional().describe("Maximum results to return")
    },
    async ({ space, query, min_trust, limit }) => {
      try {
        const items = engine.recall({ space, query, min_trust, limit });
        return jsonResult({ space, query, count: items.length, items });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 3. elephant_remember
  server.tool(
    "elephant_remember",
    "Propose or store a memory through the L4 Write Policy engine. Facts from agents divert to pending_review; T3 inputs are screened and quarantined.",
    {
      space: z.string().default("personal").describe("Target space slug"),
      category: z
        .enum(["fact", "decision", "preference", "episodic"])
        .describe("Memory category"),
      content: z.string().min(1).describe("Memory content"),
      source_quote: z.string().optional().describe("Optional provenance quote or URL"),
      trust_tier: z
        .enum(["T1", "T2", "T3"])
        .optional()
        .describe("Trust tier (T1 agent, T2 inferred, T3 untrusted external)"),
      actor_ref: z.string().optional().describe("Calling agent identifier (e.g. 'claude-code')")
    },
    async ({ space, category, content, source_quote, trust_tier, actor_ref }) => {
      try {
        const res = engine.remember({
          space,
          category,
          content,
          source_quote,
          trust_tier: trust_tier ?? "T1",
          actor_type: "agent",
          actor_ref: actor_ref ?? "mcp-agent"
        });
        return jsonResult(res);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 4a. elephant_read_file
  server.tool(
    "elephant_read_file",
    "Read a space-scoped canonical Markdown file (IDENTITY.md, VOICE.md, FACTS.md, DECISIONS.md, playbooks/*.skill.md) with its version hash.",
    {
      space: z.string().default("personal").describe("Space slug"),
      path: z.string().describe("Relative vault path (e.g. 'FACTS.md', 'IDENTITY.md')")
    },
    async ({ space, path }) => {
      try {
        return jsonResult(engine.readFile({ space, path }));
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 4b. elephant_write_file
  server.tool(
    "elephant_write_file",
    "Write to a space-scoped Markdown file with L4 policy enforcement and optimistic concurrency (expected_version). FACTS.md agent writes divert to pending_review; DECISIONS.md is append-only.",
    {
      space: z.string().default("personal").describe("Space slug"),
      path: z.string().describe("Relative vault path"),
      content: z.string().describe("Markdown content to write or append"),
      mode: z.enum(["replace", "append"]).optional().describe("Write mode ('append' required for DECISIONS.md)"),
      expected_version: z.string().optional().describe("Optimistic concurrency hash from elephant_read_file"),
      actor_ref: z.string().optional().describe("Calling agent identifier"),
      source_quote: z.string().optional().describe("Optional provenance quote")
    },
    async ({ space, path, content, mode, expected_version, actor_ref, source_quote }) => {
      try {
        const res = engine.writeFile({
          space,
          path,
          content,
          mode,
          expected_version,
          actor_type: "agent",
          actor_ref: actor_ref ?? "mcp-agent",
          trust_tier: "T1",
          source_quote
        });
        return jsonResult(res);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 5. elephant_handoff
  server.tool(
    "elephant_handoff",
    "Write a structured cross-agent session handoff note compiled into the very top of the next agent's context.",
    {
      space: z.string().default("personal").describe("Space slug"),
      summary: z.string().min(1).describe("Concise summary of where work paused"),
      open_tasks: z.array(z.string()).default([]).describe("Remaining tasks for the next agent"),
      next_files: z.array(z.string()).default([]).describe("Key file paths to inspect next"),
      actor_ref: z.string().optional().describe("Source agent name (e.g. 'claude-code')")
    },
    async ({ space, summary, open_tasks, next_files, actor_ref }) => {
      try {
        const res = engine.handoff({
          space,
          summary,
          open_tasks,
          next_files,
          actor_ref: actor_ref ?? "mcp-agent"
        });
        return jsonResult(res);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  return server;
}

export async function startElephantMcpStdio(engine: ElephantEngine): Promise<McpServer> {
  const server = createElephantMcpServer(engine);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  return server;
}
