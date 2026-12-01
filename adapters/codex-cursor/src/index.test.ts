import { describe, expect, it } from "vitest";
import { runAdapterConformanceSuite } from "@supremebrain/elephant-core";
import { codexCursorAdapter } from "./index.js";

describe("codex-cursor adapter conformance", () => {
  it("passes runAdapterConformanceSuite()", async () => {
    const result = await runAdapterConformanceSuite(codexCursorAdapter);
    expect(result.checks.filter((c) => !c.passed)).toEqual([]);
    expect(result.passed).toBe(true);
  });
});
