import { academicWeek } from "./academic-week.js";
import { capCalculator } from "./cap.js";
import type { ToolDef } from "./define.js";
import { examIcsExport } from "./exam-ics.js";
import { prerequisiteTree } from "./prereq.js";
import { timetableBuild } from "./timetable-build.js";
import { timetableClashCheck } from "./timetable-clash.js";
import { walkingTime } from "./walking.js";

/** Every free tool. The stdio server, the CLI and the docs all read this list. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const tools: ToolDef<any>[] = [
  timetableClashCheck,
  timetableBuild,
  capCalculator,
  prerequisiteTree,
  examIcsExport,
  walkingTime,
  academicWeek,
];

export function findTool(name: string): ToolDef | undefined {
  return tools.find((t) => t.name === name);
}
