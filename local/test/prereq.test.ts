import { describe, expect, it } from "vitest";
import { call } from "./fixtures.js";

describe("prerequisite_tree tool", () => {
  it("prints the tree of a module", async () => {
    const out = await call("prerequisite_tree", { moduleCode: "CCC3000" });
    expect(out.moduleCode).toBe("CCC3000");
    expect(out.tree).toContain("ALL of:");
    expect(out.tree).toContain("ANY of:");
    expect(out.tree).toContain("AAA1000");
    expect(out.satisfied).toBeUndefined();
  });

  it("says when a module has no prerequisites", async () => {
    const out = await call("prerequisite_tree", { moduleCode: "AAA1000" });
    expect(out.tree).toBe("No prerequisites");
  });

  it("is satisfied by a completed module in an ANY branch", async () => {
    const out = await call("prerequisite_tree", { moduleCode: "CCC3000", completed: ["AAA1000", "BBB2000"] });
    expect(out.satisfied).toBe(true);
    expect(out.tree).toContain("[x] AAA1000");
  });

  it("matches a prefix such as DDD% against any completed DDD module", async () => {
    const out = await call("prerequisite_tree", { moduleCode: "CCC3000", completed: ["aaa1000", "ddd2000"] });
    expect(out.satisfied).toBe(true);
  });

  it("lists what is still needed", async () => {
    const out = await call("prerequisite_tree", { moduleCode: "CCC3000", completed: ["AAA1000"] });
    expect(out.satisfied).toBe(false);
    expect(JSON.stringify(out.stillNeeded)).toMatch(/BBB2000|DDD/);
  });

  it("fails clearly for an unknown module", async () => {
    await expect(call("prerequisite_tree", { moduleCode: "ZZZ9999" })).rejects.toThrow("ZZZ9999");
  });
});
