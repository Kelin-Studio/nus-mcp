import { z } from "zod";
import { findTool } from "../src/tools/index.js";
import { ToolError } from "../src/tools/define.js";
import type { Deps, Lesson, ModuleData, VenueMap } from "../src/types.js";

export const ACAD_YEAR = "2025/2026";

const ALL_WEEKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
const ODD_WEEKS = [1, 3, 5, 7, 9, 11, 13];
const EVEN_WEEKS = [2, 4, 6, 8, 10, 12];

function lesson(classNo: string, lessonType: string, day: string, startTime: string, endTime: string, weeks: Lesson["weeks"], venue = "LT17"): Lesson {
  return { classNo, lessonType, day, startTime, endTime, weeks, venue };
}

/** Lecture on odd weeks, tutorial every week. Exam 28 Nov 2025 09:00 Singapore time. */
export const AAA1000: ModuleData = {
  acadYear: ACAD_YEAR,
  moduleCode: "AAA1000",
  title: "Alpha Studies",
  semesterData: [
    {
      semester: 1,
      examDate: "2025-11-28T01:00:00.000Z",
      examDuration: 120,
      timetable: [
        lesson("1", "Lecture", "Monday", "0900", "1100", ODD_WEEKS),
        lesson("1", "Tutorial", "Tuesday", "0900", "1000", ALL_WEEKS, "COM1-0210"),
      ],
    },
  ],
};

/** Two lecture groups (even weeks, and every week an hour later) and two tutorial groups. Exam 25 Nov 2025 13:00 SGT, 3 hours. */
export const BBB2000: ModuleData = {
  acadYear: ACAD_YEAR,
  moduleCode: "BBB2000",
  title: "Beta Methods",
  semesterData: [
    {
      semester: 1,
      examDate: "2025-11-25T05:00:00.000Z",
      examDuration: 180,
      timetable: [
        lesson("1", "Lecture", "Monday", "0900", "1100", EVEN_WEEKS),
        lesson("2", "Lecture", "Monday", "1000", "1200", ALL_WEEKS),
        lesson("1", "Tutorial", "Tuesday", "0930", "1030", ALL_WEEKS, "COM1-0210"),
        lesson("2", "Tutorial", "Wednesday", "1400", "1500", ALL_WEEKS, "COM1-0210"),
      ],
    },
  ],
};

/** Needs AAA1000 and either BBB2000 or any DDD module. No exam. */
export const CCC3000: ModuleData = {
  acadYear: ACAD_YEAR,
  moduleCode: "CCC3000",
  title: "Gamma Projects",
  prerequisite: "AAA1000 and (BBB2000 or any DDD module)",
  prereqTree: { and: ["AAA1000", { or: ["BBB2000:D", "DDD%"] }] },
  semesterData: [{ semester: 1, timetable: [lesson("1", "Lecture", "Thursday", "1000", "1200", ALL_WEEKS)] }],
};

/** No exam, semester 1 only. */
export const EEE1000: ModuleData = {
  acadYear: ACAD_YEAR,
  moduleCode: "EEE1000",
  title: "Epsilon Seminar",
  semesterData: [{ semester: 1, timetable: [lesson("1", "Seminar-Style Learning", "Friday", "1400", "1600", ALL_WEEKS)] }],
};

const MODULES: Record<string, ModuleData> = { AAA1000, BBB2000, CCC3000, EEE1000 };

export const VENUES: VenueMap = {
  LT17: { roomName: "LT17", location: { x: 103.7745, y: 1.2938 } },
  "COM1-0210": { roomName: "COM1-0210", location: { x: 103.7737, y: 1.2948 } },
  NOPOS: { roomName: "NOPOS" },
};

/** A fixed clock (1 Sep 2025, semester 1 week 4) and fixture data. No network. */
export function makeDeps(overrides: Partial<Deps> = {}): Deps {
  return {
    now: () => new Date("2025-09-01T00:00:00.000Z"),
    fetchModule: async (code: string) => {
      const found = MODULES[code.trim().toUpperCase()];
      if (!found) throw new ToolError(`Module ${code.trim().toUpperCase()} was not found.`);
      return found;
    },
    fetchVenues: async () => VENUES,
    ...overrides,
  };
}

/** Run a tool by name the way the MCP layer does: validate the input with its schema, then run it. */
export async function call(name: string, input: unknown, deps: Deps = makeDeps()): Promise<any> {
  const tool = findTool(name);
  if (!tool) throw new Error(`No tool named ${name}`);
  return tool.run(z.object(tool.shape).parse(input ?? {}), deps);
}
