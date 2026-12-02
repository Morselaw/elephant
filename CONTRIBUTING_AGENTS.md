# Contributing to SupremeBrain Vault (For Humans & AI Coding Agents)

Welcome! SupremeBrain Vault is designed so both human developers and AI coding agents (Claude Code, Cursor, Codex, Antigravity, Hermes) can add new agent adapters cleanly with minimal context.

---

## Quickest Way to Contribute: Add an Agent Adapter

Every agent adapter lives in its own isolated folder under `adapters/<agent-slug>/` (licensed **MIT**).

### Adapter Contract (~150 lines of TypeScript)
Each adapter exports one `VaultAdapter` object:

```ts
export interface VaultAdapter {
  id: string;                 // e.g. "windsurf", "cline", "zed", "aider"
  displayName: string;
  detect(): Promise<boolean>; // Returns true if this tool is present on the user's machine
  compile(input: CompiledVaultInput): Promise<CompiledFile[]>;
  install(options: { dryRun: boolean }): Promise<InstallReport>;
}
```

### Hard Invariants (Enforced by Conformance Tests)
1. **Never include `T3` (untrusted) content** in compiled output (already filtered by `core`, verified by test).
2. **Respect target token/character budgets** strictly—truncate episodic notes first, never truncate `IDENTITY.md` or approved `FACTS.md` without an explicit truncation marker.
3. **Include the header stamp** (`supremebrain_vault_version` and `space_id`) so stale compiled files are detectable.
4. **Non-destructive writes:** When updating a user-edited file (like `AGENTS.md` or `.cursorrules`), write only inside `<!-- SUPREMEBRAIN-VAULT:START --> ... <!-- SUPREMEBRAIN-VAULT:END -->` markers. Never clobber user content outside the markers.
5. **Zero network calls** inside adapters.

---

## Prompt for Your Coding Agent

Copy-paste this to your coding agent inside a fork of `supremebrain/vault`:

> Read `CONTRIBUTING_AGENTS.md` and `adapters/codex-cursor/` as a reference. Implement a new MIT-licensed adapter in `adapters/<tool-name>/` following `VaultAdapter`, add conformance tests using `runAdapterConformanceSuite()`, and verify `pnpm test` passes with zero TypeScript errors.

---

## Pull Request Checklist
- [ ] `pnpm typecheck` and `pnpm test` pass locally.
- [ ] Adapter passes `runAdapterConformanceSuite()`.
- [ ] No secrets, hardcoded paths, or network calls added.
- [ ] PR description includes the target tool name, version tested, and sample compiled output.
- [ ] DCO / CLA sign-off completed (required so SupremeBrain can offer commercial/on-prem AGPL waivers for `packages/core`).
