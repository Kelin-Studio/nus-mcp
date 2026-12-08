import { describe, expect, it } from "vitest";
import { z } from "zod";
import { runTool } from "../src/stdio.js";
import { defineTool } from "../src/tools/define.js";
import { findTool, tools } from "../src/tools/index.js";
import { makeDeps } from "./fixtures.js";

const run = (name: string, input: unknown) => {
  const tool = findTool(name);
  if (!tool) throw new Error(`No tool named ${name}`);
  return runTool(tool, input, makeDeps());
};

describe("runTool", () => {
  it("returns the result as JSON text", async () => {
    const out = await run("academic_week", { date: "2025-09-22" });
    expect(out.isError).toBeUndefined();
    expect(JSON.parse(out.content[0]!.text).label).toBe("Semester 1, Recess Week");
  });

  it("turns bad input into an error result", async () => {
    const out = await run("cap_calculator", { modules: "not a list" });
    expect(out.isError).toBe(true);
    expect(out.content[0]!.text).toContain("Bad input.");
  });

  it("turns a ToolError into an error result with its message", async () => {
    const out = await run("prerequisite_tree", { moduleCode: "ZZZ9999" });
    expect(out.isError).toBe(true);
    expect(out.content[0]!.text).toContain("ZZZ9999");
  });

  it("reports an unexpected failure without crashing", async () => {
    const boom = defineTool({
      name: "boom",
      title: "Always fails",
      description: "Throws a plain Error.",
      openWorld: false,
      shape: { n: z.number().optional() },
      async run() {
        throw new Error("boom");
      },
    });
    const out = await runTool(boom, {}, makeDeps());
    expect(out.isError).toBe(true);
    expect(out.content[0]!.text).toContain("Unexpected failure: boom");
  });
});

describe("tool list", () => {
  it("has seven tools with unique names, titles and descriptions", () => {
    expect(tools).toHaveLength(7);
    expect(new Set(tools.map((t) => t.name)).size).toBe(7);
    for (const t of tools) {
      expect(t.title.length).toBeGreaterThan(0);
      expect(t.description.length).toBeGreaterThan(20);
    }
  });

  it("finds a tool by name and returns nothing for an unknown one", () => {
    expect(findTool("walking_time")?.name).toBe("walking_time");
    expect(findTool("nope")).toBeUndefined();
  });
});
