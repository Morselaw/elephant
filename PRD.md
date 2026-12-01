# Elephant — Product Requirements Document (`PRD.md`)

**Version:** 0.1 (Open-Source MVP)  
**Date:** 2026-12-01  
**Repository:** Standalone public repo (`github.com/supremebrain/elephant`)  
**Hosted Service & Promotion:** `elephant.supremebrain.com` (linked from `supremebrain.com`)  
**Status:** Ready for standalone Antigravity Project setup (100% decoupled from `advisory.supremebrain.com`).

---

## 1. Problem Statement

Builders and professionals now run 2–5 AI agents daily (Claude Code, Cursor, Codex, Hermes, Antigravity, ChatGPT). Today's memory options fail in three ways:
1. **Vendor Silos:** ChatGPT Memory, Claude Memory, and Hermes `MEMORY.md` do not sync across tools.
2. **Black-Box APIs:** Developer memory APIs (Mem0, Zep, Supermemory) store opaque rows—users cannot read, edit, or govern what an agent wrote, and an agent's guess sits beside verified facts.
3. **Pull-Only Failure:** Agents routinely forget to call `recall` MCP tools unless core context is pushed natively into their session start.

## 2. Product Vision & One-Line Pitch

> **Elephant — Git + Firewall for Agent Memory.**  
> *Plain-Markdown memory your AI agents share—with PR-style human approval, anti-poisoning quarantine, and SQL-walled spaces.*

Elephant unifies the **memory layer**, **security firewall** (`@supremebrain/ingest-guard`), and **agent harness**: one human-readable Markdown vault you own, governed by deterministic code rules (agents propose; humans approve), and **push-compiled** into every agent's native context format.

## 3. Target Users

1. **Individuals & Personal Multi-Agent Users (Open-Source & Cloud Solo):** People juggling multiple personal bots across phone and desktop (GrokBot, Muse, Hermes, Claude, Spark, ChatGPT) who want one hosted personal coordinator without self-hosting.
2. **Builders, Agencies & Small Teams (Cloud Pro/Team):** Teams managing multiple clients/projects where cross-client context leakage or memory poisoning is unacceptable.
3. **Law Firms & Regulated Teams (Cloud Firm & On-Prem Enterprise via `advisory.supremebrain.com`):** Teams requiring hard **Client/Matter Ethical Walls** (ABA Formal Opinion 512), protective-order gating, and immutable audit logs—plus future vertical springboards (AI-Native Legal Matter OS & Automated AI Agent Elder Care).

## 4. Ruthless v0.1 MVP Scope (7–10 Day Build Target)

### IN v0.1 (Must Ship)
1. **60-Second Local Setup:** `npx @supremebrain/elephant init` creates `./elephant-vault` + local **SQLite FTS5** DB, detects installed agents, and starts the local Review UI (`localhost:4141`). Zero Docker, zero Postgres, zero API keys required.
2. **Canonical Markdown Vault + SQL-Walled Spaces:** `IDENTITY.md`, `VOICE.md`, `FACTS.md`, `DECISIONS.md`, and `playbooks/*.skill.md`, partitioned by `space_id` (`personal`, `business`, `client/<slug>`).
3. **Deterministic Write Policy (L4) + Append-Only Event Ledger (L1):**
   - `FACTS.md` is **human-only** (agent writes route to `pending_review`).
   - `DECISIONS.md` is **append-only** (dated entries only; no overwrites).
   - Trust Tiers `T0` (Owner) → `T3` (Untrusted web/email/tool output, quoted-only, **never** compiled into push context).
4. **5-Tool Local MCP Server (`stdio`):** `elephant_status`, `elephant_recall`, `elephant_remember`, `elephant_read_file`/`elephant_write_file`, and **`elephant_handoff`** (cross-agent *"where I left off"* brief).
5. **Push Compiler (L3) for 3 Core Agents:**
   - **Claude Code:** `SessionStart` hook + MCP config
   - **Cursor / Codex / Gemini CLI:** Managed `AGENTS.md` block + `.agents/skills/`
   - **Hermes:** `USER.md` (≤1,375 chars) + `MEMORY.md` (≤2,200 chars)
6. **Minimal Local Web UI (`localhost:4141`):** Space switcher, Markdown viewer, 1-click Review Queue (approve/reject agent proposals with source provenance), and copy-paste setup snippets.

### DEFERRED (Explicitly Out of v0.1)
- **v0.1.5:** Two-way Obsidian folder sync daemon, Docker Compose (`Postgres + pgvector`), optional semantic embeddings (BYO key/Ollama).
- **v0.2 (Cloud Retention Drivers):** `elephant_verify` (fresh-context independent reviewer), **L0 Dream worker** (offline dedupe/contradiction/pattern promotion), bitemporal `as_of` queries, OAuth 2.1 remote MCP for ChatGPT/claude.ai, voice memo ingest.
- **v0.3 (Speed & Enterprise):** Local System-One `decide` model (**Laya**, Apache 2.0) behind a clean provider interface, multi-seat RBAC, conflicts-style *"who can see this space"* reports, audit-log exports.

## 5. Open-Core Monetization & Licensing (Market-Validated)

| Tier | Distribution | Price | Value Proposition |
| :--- | :--- | :--- | :--- |
| **Open-Source Core** | `github.com/supremebrain/elephant` | **\$0** | Local SQLite, unlimited local spaces, CLI + MCP + Push Compiler + Review UI + `IngestGuard` T3 screening. |
| **Elephant Solo Cloud** | `elephant.supremebrain.com` | **\$15–\$19/mo** (or **\$144–\$180/yr** annual) | Coordinates an individual's personal bot fleet (GrokBot, Muse, Hermes, Claude, Spark across phone & desktop) with hosted `mcp.supremebrain.com`, 3 walled spaces, 5,000 syncs/mo, per-vault encryption at rest *(never claim "zero-knowledge")*. Priced below \$20/mo AI IDE anchors; annual billing clears Stripe's fee floor. |
| **Elephant Pro / Team** | `elephant.supremebrain.com` | **\$79/mo flat** (or \$780/yr) | Flat-rate agency/team governance: unlimited SQL-walled client spaces, shared OAuth 2.1 MCP connectors, 25,000 syncs/mo, `elephant_verify`, Dream worker (undercuts Zep Flex \$125/mo & Supermemory Biz \$100–\$249/mo). |
| **Team / Firm & On-Prem** | `elephant.` + `advisory.` | **\$249/mo** (10 seats) / **\$15K–\$75K+** On-Prem VPC | Hard client/matter ethical walls, RBAC, immutable audit exports, AGPL commercial waiver, single-tenant VPC/on-prem setup (foundation for Legal Matter OS & future Elder Care springboards). |

- **Licensing:** `MIT` for `packages/cli`, `packages/mcp`, `adapters/*`, and `SKILL.md` specs. `AGPLv3` + Commercial License Exception (with lightweight **CLA/DCO from PR #1**) for `packages/core` and `packages/ui`.
- **Two-Repo Security Firewall:** Hosted auth, Stripe webhooks, KEK/DEK encryption, and multi-tenant DB/RLS live strictly in a **separate private repo** (`Morselaw/elephant-cloud`) that imports `@supremebrain/elephant-core` as a pinned dependency.

## 6. Success Metrics (First 30 Days Post-Launch)
- **GitHub Pull:** ≥250 stars or ≥1 organic HN/Reddit/X thread with 25+ substantive builder comments.
- **Swarm Contributions:** ≥5 external adapter PRs via `CONTRIBUTING_AGENTS.md`.
- **Cloud Signal:** ≥25 double-opt-in waitlist signups on `elephant.supremebrain.com` for hosted Cloud Solo/Pro.
