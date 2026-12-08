import { z } from "zod";
import { defineTool, ToolError } from "./define.js";

/** NUS 5 point scale. Grades not listed here (S, U, CS, CU, EXE, IP, W) do not count towards CAP. */
export const GRADE_POINTS: Record<string, number> = {
  "A+": 5,
  A: 5,
  "A-": 4.5,
  "B+": 4,
  B: 3.5,
  "B-": 3,
  "C+": 2.5,
  C: 2,
  "D+": 1.5,
  D: 1,
  F: 0,
};

const MAX_CAP = 5;
const round2 = (n: number) => Math.round(n * 100) / 100;

export interface GradedModule {
  code?: string;
  grade: string;
  credits: number;
}

export interface CapSummary {
  cap: number | null;
  countedMcs: number;
  gradePoints: number;
  excluded: string[]; // codes or grades that do not count
}

/** CAP = sum(grade points x MCs) / sum(MCs) over graded modules. */
export function computeCap(modules: GradedModule[], currentCap = 0, currentMcs = 0): CapSummary {
  let points = currentCap * currentMcs;
  let mcs = currentMcs;
  const excluded: string[] = [];
  for (const m of modules) {
    const grade = m.grade.trim().toUpperCase();
    const value = GRADE_POINTS[grade];
    if (value === undefined) {
      excluded.push(m.code ? `${m.code} (${grade})` : grade);
      continue;
    }
    points += value * m.credits;
    mcs += m.credits;
  }
  return { cap: mcs === 0 ? null : round2(points / mcs), countedMcs: mcs, gradePoints: round2(points), excluded };
}

/** The lowest grade whose points reach `average`, or null if even A is not enough. */
export function minimumGrade(average: number): string | null {
  const ladder = Object.entries(GRADE_POINTS).sort((a, b) => a[1] - b[1]);
  return ladder.find(([, points]) => points >= average)?.[0] ?? null;
}

export const capCalculator = defineTool({
  name: "cap_calculator",
  title: "NUS CAP calculator",
  description:
    "Work out an NUS CAP (cumulative average point, 5.0 scale) from module grades and credits, and optionally the average grade needed in the remaining MCs to reach a target CAP. Works offline. Does not state honours classifications.",
  openWorld: false,
  shape: {
    modules: z
      .array(z.object({ code: z.string().optional(), grade: z.string().describe("A+, A, A-, B+, B, B-, C+, C, D+, D, F. S/U and CS/CU are ignored."), credits: z.number().positive().describe("Modular credits (MCs), usually 4.") }))
      .describe("Modules to count. Leave empty to plan from currentCap and currentMcs alone."),
    currentCap: z.number().min(0).max(MAX_CAP).optional().describe("CAP you already have, if the modules above are only the new ones."),
    currentMcs: z.number().min(0).optional().describe("Graded MCs behind currentCap."),
    targetCap: z.number().min(0).max(MAX_CAP).optional().describe("The CAP you want to finish on."),
    remainingMcs: z.number().positive().optional().describe("Graded MCs still to take. Needed with targetCap."),
  },
  run(input) {
    if ((input.currentCap === undefined) !== (input.currentMcs === undefined)) {
      throw new ToolError("Give currentCap and currentMcs together, or neither.");
    }
    const summary = computeCap(input.modules, input.currentCap ?? 0, input.currentMcs ?? 0);
    const result: Record<string, unknown> = { ...summary };

    if (input.targetCap !== undefined) {
      if (input.remainingMcs === undefined) throw new ToolError("targetCap needs remainingMcs.");
      const total = summary.countedMcs + input.remainingMcs;
      const required = (input.targetCap * total - summary.gradePoints) / input.remainingMcs;
      result.target = {
        targetCap: input.targetCap,
        remainingMcs: input.remainingMcs,
        requiredAverage: round2(required),
        feasible: required <= MAX_CAP,
        minimumGradeOnAverage: required <= 0 ? "any grade" : minimumGrade(required),
      };
    }
    return result;
  },
});
