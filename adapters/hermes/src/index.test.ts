import { describe, expect, it } from "vitest";
import { runAdapterConformanceSuite } from "@supremebrain/elephant-core";
import { hermesAdapter } from "./index.js";

describe("hermes adapter conformance", () => {
  it("passes runAdapterConformanceSuite()", async () => {
    const result = await runAdapterConformanceSuite(hermesAdapter);
    expect(result.checks.filter((c) => !c.passed)).toEqual([]);
    expect(result.passed).toBe(true);
  });
});
