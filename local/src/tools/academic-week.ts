import { z } from "zod";
import { isoToDay, singaporeDay, weekInfo } from "../calendar.js";
import { defineTool, ToolError } from "./define.js";

export const academicWeek = defineTool({
  name: "academic_week",
  title: "NUS academic week",
  description:
    "Which NUS academic week a date falls in: semester, week number, and whether it is an instructional, Recess, Reading or Examination week. Defaults to today in Singapore. Works offline.",
  openWorld: false,
  shape: {
    date: z.string().optional().describe("Date as YYYY-MM-DD. Defaults to today in Singapore."),
  },
  run({ date }, deps) {
    let day: number;
    try {
      day = date ? isoToDay(date) : singaporeDay(deps.now());
    } catch (e) {
      throw new ToolError((e as Error).message);
    }
    return weekInfo(day);
  },
});
