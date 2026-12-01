# Elephant v0.1 — Technical Specification (`SPEC.md`)

**Version:** 0.1  
**Date:** 2026-12-01  
**Upstream Reference:** Synthesized from `supremebrain-archive` branch `origin/claude/elephant-2-specs` (docs `06 §8`, `07`, `08`, `13`, `14`) and trimmed for a 7–10 day standalone open-source MVP.

---

## 1. Architecture Overview

```
             ┌──────────────────── LOCAL AGENTS (v0.1) ────────────────────┐
             │  Claude Code (Hook + MCP) · Cursor/Codex (AGENTS.md) ·      │
             │  Hermes (USER.md / MEMORY.md)                               │
             └──────────────┬─────────────────────────────▲────────────────┘
                MCP calls   │                             │ L3 Push Compiler
                            ▼                             │
┌───────────────────────────── ELEPHANT CORE (LOCAL) ─────────────────────────────┐
│  L4 POLICY    Deterministic write policy · Trust tiers T0–T3 · SQL Space Walls  │
│  L3 COMPILER  Vault -> token/char-budgeted native agent artifacts               │
│  L2 INDEX     Rebuildable SQLite FTS5 index (pgvector adapter in v0.1.5/Cloud)  │
│  L1 CANON     Plain Markdown files + append-only event ledger (`events`)        │
└─────────────────────────────────────────────────────────────────────────────────┘
```

**Core Invariant:** `L1` (Markdown files + event ledger) is the sole source of truth. `L2` and `L3` can be deleted and rebuilt deterministically from `L1`. Every mutation to `L1` passes through `L4`.

---

## 2. Standalone Repository Layout (`github.com/supremebrain/elephant`)

TypeScript strict mode, `pnpm` workspace, Node.js 22+:

```text
elephant/
├── packages/
│   ├── core/          # [AGPLv3] Vault parser, L4 policy engine, L1 ledger, L2 SQLite FTS5, L3 compiler
│   ├── ui/            # [AGPLv3] Lightweight local web UI (localhost:4141) for Review Queue & Space Browser
│   ├── mcp/           # [MIT]    Official @modelcontextprotocol/sdk stdio server (5 tools)
│   └── cli/           # [MIT]    `elephant init | compile | sync | handoff | review | mcp`
├── adapters/          # [MIT]    Isolated ~150-line agent plugins + conformance tests
│   ├── claude-code/   # SessionStart hook + MCP registration
│   ├── codex-cursor/  # Managed AGENTS.md block + .agents/skills/
│   └── hermes/        # USER.md (<=1,375 chars) + MEMORY.md (<=2,200 chars)
├── docs/
│   └── SKILL.md       # Agent Skills standard file
├── CONTRIBUTING_AGENTS.md
├── LICENSE-AGPL       # packages/core, packages/ui
├── LICENSE-MIT        # packages/cli, packages/mcp, adapters/*
└── README.md
```

---

## 3. L1 Data Model (SQLite v0.1, Postgres-Compatible Schema)

All tables carry `space_id` so cross-space isolation is enforced in SQL from day one:

```sql
CREATE TABLE spaces (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('personal', 'business', 'firm', 'client', 'matter')),
  slug TEXT NOT NULL UNIQUE,
  wall INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE events (
  id TEXT PRIMARY KEY,
  space_id TEXT NOT NULL REFERENCES spaces(id),
  kind TEXT NOT NULL, -- 'capture' | 'write' | 'approve' | 'reject' | 'handoff'
  actor_type TEXT NOT NULL CHECK (actor_type IN ('owner', 'agent', 'system')),
  actor_ref TEXT NOT NULL,
  trust_tier TEXT NOT NULL CHECK (trust_tier IN ('T0', 'T1', 'T2', 'T3')),
  payload_json TEXT NOT NULL,
  source_quote TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE memories (
  id TEXT PRIMARY KEY,
  space_id TEXT NOT NULL REFERENCES spaces(id),
  category TEXT NOT NULL CHECK (category IN ('fact', 'decision', 'preference', 'episodic', 'handoff')),
  content TEXT NOT NULL,
  trust_tier TEXT NOT NULL CHECK (trust_tier IN ('T0', 'T1', 'T2', 'T3')),
  status TEXT NOT NULL CHECK (status IN ('active', 'pending_review', 'rejected', 'superseded')),
  origin_event_id TEXT NOT NULL REFERENCES events(id),
  valid_from TEXT NOT NULL,
  valid_to TEXT,
  recorded_at TEXT NOT NULL
);

CREATE VIRTUAL TABLE memories_fts USING fts5(
  memory_id UNINDEXED,
  space_id UNINDEXED,
  content
);
```

---

## 4. L4 Deterministic Write Policy Engine

Models propose; TypeScript code enforces every rule:

| File / Category | Allowed Path Pattern | Write Rule |
| :--- | :--- | :--- |
| `FACTS.md` / `fact` | `^FACTS\.md$` | **T0 Owner only.** Any agent (`T1`/`T2`) write is diverted to `memories` with `status = 'pending_review'` until approved in the Review UI. |
| `DECISIONS.md` | `^DECISIONS\.md$` | **Append-only.** Mode must be `append`; engine prepends ISO date. Full-file replace is rejected for all callers. |
| `IDENTITY.md`, `VOICE.md`, `playbooks/*.skill.md` | Strict allowlist regex | Optimistic concurrency (`expected_version`); mismatch returns `409 version_conflict`. |
| `T3` Untrusted Input | Web pages, emails, PDFs, external tool output | Screened by `@supremebrain/ingest-guard` (4-layer structural stripping + prompt-injection quarantine) before ingestion. Stored only as quoted source (`trust_tier = 'T3'`). **Hard invariant:** `T3` records are NEVER included in L3 compiled push context and NEVER trigger tool calls. |

---

## 5. L3 Push Compiler Contracts

Every compiled artifact includes a header comment with `vault_version` and `space_id`:

| Adapter | Target Artifact | Hard Budget | Trigger |
| :--- | :--- | :--- | :--- |
| `claude-code` | `SessionStart` hook stdout (`additionalContext`) | ≤ 3,000 tokens | Session start / `elephant compile` |
| `codex-cursor` | Managed `<!-- ELEPHANT:START -->` block in `AGENTS.md` | ≤ 2,000 tokens | `elephant compile` / file watcher |
| `hermes` | `USER.md` + `MEMORY.md` | `USER.md` ≤ 1,375 chars; `MEMORY.md` ≤ 2,200 chars | `elephant compile` / pre-session |

---

## 6. MCP Tool Surface (v0.1 — 5 Tools)

1. `elephant_status` — Active space, vault version, pending review count, file list.
2. `elephant_recall({ space, query, min_trust?, limit? })` — SQL-filtered FTS5 search over active memories + Markdown files; returns `trust_tier` and provenance.
3. `elephant_remember({ space, category, content, source_quote?, trust_tier? })` — Routed through L4; returns `{ id, status: "active" | "pending_review" }`.
4. `elephant_read_file` / `elephant_write_file` — Space-scoped Markdown read/write with `expected_version` and L4 enforcement.
5. `elephant_handoff({ space, summary, open_tasks[], next_files[] })` — Writes a structured session handoff note compiled into the very top of the next agent's context.

*(Interface stub only in v0.1: `DecideProvider` in `packages/core/src/providers/decide.ts` for future Phase v0.3 Laya local System-One evaluation.)*

---

## 7. v0.1 Acceptance Criteria (Must Pass Before Launch)

- **E-01 (Space Wall):** Querying `space = 'matter-a'` returns **zero** rows from `matter-b` across both SQL and FTS5 paths.
- **E-02 (FACTS Protection):** An agent calling `elephant_remember` with `category = 'fact'` or `elephant_write_file('FACTS.md')` never modifies `FACTS.md` directly; it creates a `pending_review` item.
- **E-03 (T3 Isolation):** Content ingested with `trust_tier = 'T3'` never appears in any L3 compiled artifact.
- **E-04 (Hermes Budgets):** Compiled `USER.md` is strictly ≤ 1,375 chars and `MEMORY.md` is strictly ≤ 2,200 chars.
- **E-05 (Cross-Agent Handoff):** A fact approved in `localhost:4141` + a handoff written from Claude Code appears in Cursor/Hermes compiled context on next session start with zero tool calls.
- **E-06 (Deterministic Rebuild):** Deleting `memories_fts` and compiled outputs and running `elephant compile` reproduces identical outputs from `L1`.

---

## 8. Two-Repo Cloud Security Boundary (`elephant.supremebrain.com`)

`github.com/supremebrain/elephant` contains **zero** authentication, **zero** Stripe webhooks, **zero** multi-tenant RLS, and **zero** KEK/DEK secrets. The hosted SaaS (`elephant.supremebrain.com` + `mcp.supremebrain.com`) lives in a separate private repository (`Morselaw/elephant-cloud`) that imports `@supremebrain/elephant-core` and wraps it with Supabase Auth, Stripe restricted keys, and per-vault AES-256-GCM envelope encryption (with mandatory `/security` and `/subprocessors` pages and zero "zero-knowledge" claims).
