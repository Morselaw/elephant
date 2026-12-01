import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import {
  ElephantError,
  type ElephantAdapter,
  type ElephantEngine,
  type SpaceKind
} from "@supremebrain/elephant-core";
import { renderUiHtml } from "./html.js";

export interface ReviewUiServerOptions {
  engine: ElephantEngine;
  adapters?: ElephantAdapter[];
  host?: string;
  port?: number;
}

export interface ReviewUiHandle {
  server: Server;
  url: string;
  port: number;
  close(): Promise<void>;
}

export const MAX_BODY_BYTES = 1024 * 1024; // 1 MB

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload)
  });
  res.end(payload);
}

function isAllowedLocalOrigin(origin: string | undefined, boundPort: number): boolean {
  if (!origin) return true; // Non-browser local clients (curl/tests) omit Origin
  return (
    origin === `http://localhost:${boundPort}` ||
    origin === `http://127.0.0.1:${boundPort}`
  );
}

async function readJsonBody(
  req: IncomingMessage,
  maxBytes = MAX_BODY_BYTES
): Promise<Record<string, unknown>> {
  const contentLength = Number(req.headers["content-length"] ?? 0);
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new ElephantError(
      "payload_too_large",
      `Request body exceeds maximum allowed size (${maxBytes} bytes).`,
      413
    );
  }

  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
    total += buf.length;
    if (total > maxBytes) {
      throw new ElephantError(
        "payload_too_large",
        `Request body exceeds maximum allowed size (${maxBytes} bytes).`,
        413
      );
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    throw new ElephantError("invalid_json", "Request body must be valid JSON.", 400);
  }
}

export async function startReviewUiServer(
  options: ReviewUiServerOptions
): Promise<ReviewUiHandle> {
  const { engine, adapters = [] } = options;
  const host = options.host ?? "127.0.0.1";
  const port = options.port ?? 4141;

  let boundPort = port;

  const server = createServer(async (req, res) => {
    try {
      const method = req.method ?? "GET";
      const parsedUrl = new URL(req.url ?? "/", `http://${host}:${boundPort}`);
      const pathname = parsedUrl.pathname;

      // Localhost CSRF / Origin guard for all state-mutating endpoints
      if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
        const origin = req.headers.origin;
        if (!isAllowedLocalOrigin(origin, boundPort)) {
          sendJson(res, 403, {
            error: "forbidden_origin",
            message: `Cross-origin write blocked from "${origin}". Only localhost:${boundPort} is permitted.`
          });
          return;
        }
      }

      if (method === "GET" && pathname === "/") {
        const html = renderUiHtml(engine.vaultDir);
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(html);
        return;
      }

      if (method === "GET" && pathname === "/api/health") {
        sendJson(res, 200, { ok: true, service: "elephant-ui" });
        return;
      }

      if (method === "GET" && pathname === "/api/spaces") {
        sendJson(res, 200, { spaces: engine.listSpaces() });
        return;
      }

      if (method === "POST" && pathname === "/api/spaces") {
        const body = await readJsonBody(req);
        const slug = String(body.slug ?? "");
        const kind = (body.kind ?? "personal") as SpaceKind;
        const space = engine.initSpace(slug, kind);
        sendJson(res, 201, { space });
        return;
      }

      // GET /api/reviews?space=...
      if (method === "GET" && pathname === "/api/reviews") {
        const space = parsedUrl.searchParams.get("space") ?? undefined;
        const reviews = engine.listPendingReviews(space);
        sendJson(res, 200, { reviews });
        return;
      }

      // POST /api/reviews/:id/approve
      const approveMatch = pathname.match(/^\/api\/reviews\/([^/]+)\/approve$/);
      if (method === "POST" && approveMatch) {
        const id = decodeURIComponent(approveMatch[1]!);
        const result = engine.approveMemory(id, "owner-ui");
        const space = engine.getSpace(result.memory.space_id);
        let compiled = null;
        if (adapters.length > 0) {
          compiled = await engine.compile(space.slug, adapters);
        }
        sendJson(res, 200, { ...result, compiled });
        return;
      }

      // POST /api/reviews/:id/reject
      const rejectMatch = pathname.match(/^\/api\/reviews\/([^/]+)\/reject$/);
      if (method === "POST" && rejectMatch) {
        const id = decodeURIComponent(rejectMatch[1]!);
        const body = await readJsonBody(req);
        const reason = typeof body.reason === "string" ? body.reason : undefined;
        const result = engine.rejectMemory(id, "owner-ui", reason);
        sendJson(res, 200, result);
        return;
      }

      // /api/spaces/:slug/status | /files | /compile | /remember
      const spaceActionMatch = pathname.match(
        /^\/api\/spaces\/([^/]+)\/(status|files|compile|remember)$/
      );
      if (spaceActionMatch) {
        const slug = decodeURIComponent(spaceActionMatch[1]!);
        const action = spaceActionMatch[2]!;

        if (method === "GET" && action === "status") {
          sendJson(res, 200, engine.status(slug));
          return;
        }
        if (method === "GET" && action === "files") {
          sendJson(res, 200, { files: engine.listFiles(slug) });
          return;
        }
        if (method === "POST" && action === "compile") {
          const result = await engine.compile(slug, adapters);
          sendJson(res, 200, result);
          return;
        }
        if (method === "POST" && action === "remember") {
          const body = await readJsonBody(req);
          const result = engine.remember({
            space: slug,
            category: (body.category ?? "fact") as "fact" | "decision" | "preference" | "episodic",
            content: String(body.content ?? ""),
            source_quote: typeof body.source_quote === "string" ? body.source_quote : undefined,
            trust_tier: (body.trust_tier ?? "T1") as "T0" | "T1" | "T2" | "T3",
            actor_type: "agent",
            actor_ref: typeof body.actor_ref === "string" ? body.actor_ref : "claude-code"
          });
          sendJson(res, 201, result);
          return;
        }
      }

      sendJson(res, 404, { error: "not_found", path: pathname });
    } catch (err) {
      if (err instanceof ElephantError) {
        sendJson(res, err.statusCode, { error: err.code, message: err.message });
        return;
      }
      sendJson(res, 500, {
        error: "internal_error",
        message: err instanceof Error ? err.message : String(err)
      });
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => resolve());
  });

  const addr = server.address() as AddressInfo;
  boundPort = addr.port;
  const url = `http://${host === "127.0.0.1" ? "localhost" : host}:${boundPort}`;

  return {
    server,
    url,
    port: boundPort,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      })
  };
}
