# SupremeBrain Vault

**Plain-Markdown memory your AI agents share—and can't silently corrupt.**

Stop re-teaching Claude Code, Cursor, Codex, and Hermes every time you switch tools. SupremeBrain Vault compiles one human-readable Markdown vault into every agent's native context—with deterministic write governance so agents propose facts, and **you** approve them.

> **Prefer zero setup across devices?** Hosted SupremeBrain Vault Cloud is coming at **[vault.supremebrain.com](https://vault.supremebrain.com)** *(per-vault encryption at rest, hosted MCP, zero server maintenance).*

---

## Why SupremeBrain Vault?

- **Push + Pull (Agents don't forget):** Most MCP memory servers rely on agents remembering to call `recall`. SupremeBrain Vault **pushes** a token-budgeted core directly into `CLAUDE.md` hooks, `AGENTS.md`, and Hermes `USER.md`/`MEMORY.md`—while keeping MCP `recall` for deep search.
- **Plain Markdown You Own:** Your vault is normal `.md` files (`IDENTITY.md`, `VOICE.md`, `FACTS.md`, `DECISIONS.md`, `playbooks/*.skill.md`) backed by an append-only event ledger.
- **Deterministic Write Governance:** Code—not the LLM—decides what gets written. Agents cannot silently edit `FACTS.md` (writes go to a 1-click Review Queue), `DECISIONS.md` is append-only, and untrusted web/email text (`T3`) never compiles into agent prompts.
- **SQL-Walled Spaces:** Keep `personal`, `business`, and `client/<slug>` memory strictly isolated in SQL—cross-space recall is impossible by construction.
- **Instant Cross-Agent Handoffs:** Pause work in Claude Code (`vault_handoff`), open Cursor or Hermes 5 seconds later, and pick up right where you left off with zero copy-pasting.

---

## 60-Second Quickstart (Zero Docker, Zero API Keys)

```bash
npx @supremebrain/vault init
```

That creates `./supremebrain-vault`, initializes a local SQLite FTS5 index, installs hooks/MCP configs for detected agents, and opens the local Review Queue at `http://localhost:4141`.

### 30-Second Demo Flow
1. Tell **Claude Code**: *"Remember: Acme Corp requires Delaware governing law, and hand off my auth refactor paused at `session.ts`."*
2. Open `http://localhost:4141` → approve the proposed `FACTS.md` entry in 1 click.
3. Open **Cursor** or **Hermes** → your approved fact and `session.ts` handoff are already compiled into context—no tool call required.

---

## Adding an Adapter (Built for Humans *and* Coding Agents)

Want SupremeBrain Vault to support Windsurf, Cline, Zed, Aider, or Logseq? Each adapter is an isolated ~150-line TypeScript module with conformance tests.

Read **[CONTRIBUTING_AGENTS.md](./CONTRIBUTING_AGENTS.md)**—you can point your own coding agent directly at it to generate and test a PR.

---

## Licensing

| Packages | License | Why |
| :--- | :--- | :--- |
| `packages/cli`, `packages/mcp`, `adapters/*`, `docs/SKILL.md` | **MIT** | Zero friction for adoption, plugins, and integrations. |
| `packages/core`, `packages/ui` | **AGPLv3** (+ Commercial License) | Free to self-host forever; commercial/on-prem enterprise waivers available via [advisory.supremebrain.com](https://advisory.supremebrain.com). |

---

Built by **[SupremeBrain.com](https://supremebrain.com)** · Hosted Cloud: **[vault.supremebrain.com](https://vault.supremebrain.com)** · Vetted Agentic Tools: **[tools.supremebrain.com](https://tools.supremebrain.com)**
