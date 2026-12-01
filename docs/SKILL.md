---
name: elephant-memory
description: Shared plain-Markdown memory with deterministic write governance, SQL-walled spaces, and cross-agent handoffs via Elephant MCP.
---

# Elephant Memory Skill

Use Elephant to read, recall, propose memories, and hand off work across AI agents (Claude Code, Cursor, Codex, Hermes).

## Available MCP Tools

1. `elephant_status` — Check active space, vault version, pending review count, and vault files.
2. `elephant_recall` — Search active memories and Markdown files within a single SQL-walled space.
3. `elephant_remember` — Propose or store a memory (`fact`, `decision`, `preference`, `episodic`).
   - Facts written by agents automatically go to `pending_review` for owner approval in the Review Queue (`http://localhost:4141`).
   - Untrusted external content (`trust_tier: "T3"`) is screened and quarantined, and is never compiled into push context.
4. `elephant_read_file` / `elephant_write_file` — Read or update space-scoped Markdown files (`IDENTITY.md`, `VOICE.md`, `FACTS.md`, `DECISIONS.md`, `playbooks/*.skill.md`) with optimistic concurrency (`expected_version`).
   - `DECISIONS.md` is append-only (`mode: "append"`).
   - `FACTS.md` agent writes are diverted to `pending_review`.
5. `elephant_handoff` — Write a structured session handoff (`summary`, `open_tasks`, `next_files`) that compiles to the very top of the next agent's context.

## Operating Rules

- Never mix data across spaces (`personal`, `business`, `client/<slug>`).
- When pausing work for another agent, call `elephant_handoff` before ending the session.
- Never paste untrusted web/email text as `T0`/`T1`; tag external excerpts as `trust_tier: "T3"`.
