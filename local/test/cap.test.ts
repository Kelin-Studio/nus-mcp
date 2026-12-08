import { describe, expect, it } from "vitest";
import { ToolError } from "../src/tools/define.js";
import { computeCap, minimumGrade } from "../src/tools/cap.js";
import { call } from "./fixtures.js";

describe("computeCap", () => {
  it("weights grade points by modular credits", () => {
    const out = computeCap([
      { code: "X", grade: "A", credits: 4 },
      { code: "Y", grade: "B+", credits: 4 },
    ]);
    expect(out.cap).toBe(4.5);
    expect(out.countedMcs).toBe(8);
    expect(out.gradePoints).toBe(36);
  });

  it("adds to an existing CAP", () => {
    const out = computeCap([{ grade: "A", credits: 4 }], 4, 20);
    expect(out.cap).toBe(4.17);
    expect(out.countedMcs).toBe(24);
  });

  it("leaves out modules that carry no grade points", () => {
    const out = computeCap([
      { code: "X", grade: "A", credits: 4 },
      { code: "Z", grade: "S", credits: 4 },
    ]);
    expect(out.countedMcs).toBe(4);
    expect(out.excluded).toHaveLength(1);
  });

  it("has no CAP before any graded module", () => {
    expect(computeCap([]).cap).toBeNull();
  });

  it("is not case sensitive and trims grades", () => {
    expect(computeCap([{ grade: " b+ ", credits: 4 }]).cap).toBe(4);
  });
});

describe("minimumGrade", () => {
  it("finds the lowest grade that reaches an average", () => {
    expect(minimumGrade(3.2)).toBe("B");
  });

  it("is null when the average is out of reach", () => {
    expect(minimumGrade(5.6)).toBeNull();
  });
});

describe("cap_calculator tool", () => {
  it("works out the average needed for a target", async () => {
    const out = await call("cap_calculator", { modules: [], currentCap: 4, currentMcs: 40, targetCap: 4.5, remainingMcs: 40 });
    expect(out.target.requiredAverage).toBe(5);
    expect(out.target.feasible).toBe(true);
    expect(out.target.minimumGradeOnAverage).toMatch(/^A\+?$/);
  });

  it("says when a target cannot be reached", async () => {
    const out = await call("cap_calculator", { modules: [], currentCap: 4, currentMcs: 40, targetCap: 4.8, remainingMcs: 40 });
    expect(out.target.requiredAverage).toBe(5.6);
    expect(out.target.feasible).toBe(false);
  });

  it("asks for currentCap and currentMcs together", async () => {
    await expect(call("cap_calculator", { modules: [], currentCap: 4 })).rejects.toThrow(ToolError);
    await expect(call("cap_calculator", { modules: [], currentCap: 4 })).rejects.toThrow("together");
  });

  it("asks for remainingMcs with a target", async () => {
    await expect(call("cap_calculator", { modules: [], targetCap: 4.5 })).rejects.toThrow("remainingMcs");
  });
});
