import { describe, expect, it } from "vitest";
import { runAdapterConformanceSuite } from "@supremebrain/elephant-core";
import { claudeCodeAdapter } from "./index.js";

describe("claude-code adapter conformance", () => {
  it("passes runAdapterConformanceSuite()", async () => {
    const result = await runAdapterConformanceSuite(claudeCodeAdapter);
    expect(result.checks.filter((c) => !c.passed)).toEqual([]);
    expect(result.passed).toBe(true);
  });
});
