import { z } from "zod";
import { dayToIso, singaporeDay, weekInfo } from "../calendar.js";
import { clashCount, firstClashDay, slotLabel, slotsOf, type Slot } from "../timetable.js";
import { defineTool, ToolError } from "./define.js";

interface Clash {
  a: string;
  b: string;
  day: string;
  sharedDays: number;
  firstDate: string;
}

const selection = z.object({
  moduleCode: z.string().describe("Module code such as CS2030."),
  lessons: z
    .array(
      z.object({
        lessonType: z.string().describe("Lesson type as NUSMods names it: Lecture, Tutorial, Laboratory, Recitation, Sectional Teaching."),
        classNo: z.string().describe("Class number such as 1, 05 or 07A."),
      }),
    )
    .min(1),
});

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const timetableClashCheck = defineTool({
  name: "timetable_clash_check",
  title: "Check a NUS timetable for clashes",
  description:
    "Check chosen NUS lessons for clashes. Each lesson is expanded into the dates it really runs on, so a lesson in odd weeks next to one in even weeks at the same hour is not a clash. Returns every clashing pair with the first shared date. Lesson data from NUSMods.",
  openWorld: true,
  shape: {
    selections: z.array(selection).min(1).max(12).describe("The modules and the lessons you picked, for example [{moduleCode:\"CS2030\", lessons:[{lessonType:\"Lecture\", classNo:\"1\"}]}]."),
    semester: z.number().int().min(1).max(4).optional().describe("1, 2, or 3 and 4 for the Special Terms. Defaults to the current semester, or 1."),
    acadYear: z.string().optional().describe("Academic year such as 2025/2026. Defaults to the current one."),
  },
  async run({ selections, semester, acadYear }, deps) {
    const chosen = semester ?? weekInfo(singaporeDay(deps.now())).semester ?? 1;
    const picked: Slot[] = [];
    const unmatched: { moduleCode: string; lessonType: string; classNo: string; reason: string }[] = [];

    for (const entry of selections) {
      const mod = await deps.fetchModule(entry.moduleCode, acadYear);
      const slots = slotsOf(mod, chosen);
      if (slots.length === 0) throw new ToolError(`${mod.moduleCode} has no lessons in semester ${chosen} of AY ${mod.acadYear}.`);
      for (const want of entry.lessons) {
        const found = slots.filter((s) => same(s.lessonType, want.lessonType) && same(s.classNo, want.classNo));
        if (found.length === 0) {
          unmatched.push({ moduleCode: mod.moduleCode, lessonType: want.lessonType, classNo: want.classNo, reason: "No such lesson in this semester." });
        } else {
          picked.push(...found);
        }
      }
    }

    const clashes: Clash[] = [];
    for (let i = 0; i < picked.length; i += 1) {
      for (let j = i + 1; j < picked.length; j += 1) {
        const a = picked[i]!;
        const b = picked[j]!;
        const first = firstClashDay(a, b);
        if (first === null) continue;
        clashes.push({
          a: `${slotLabel(a)} (${a.day} ${a.start}-${a.end})`,
          b: `${slotLabel(b)} (${b.day} ${b.start}-${b.end})`,
          day: a.day,
          sharedDays: clashCount(a, b),
          firstDate: dayToIso(first),
        });
      }
    }

    return {
      semester: chosen,
      clashFree: clashes.length === 0 && unmatched.length === 0,
      lessonsChecked: picked.length,
      clashes,
      unmatched,
    };
  },
});
