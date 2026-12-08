import { isoToDay, mondayOnOrBefore, parseAcadYear, semesterStartDay, type SemesterNumber } from "./calendar.js";
import { ToolError } from "./tools/define.js";
import type { Lesson, ModuleData } from "./types.js";

/**
 * Timetable maths shared by the clash checker and the builder.
 *
 * A lesson is turned into the set of calendar days it really happens on, so two lessons clash only when
 * they overlap in time on a day they both run. That is what lets a lesson in odd weeks sit next to one in
 * even weeks at the same hour.
 */

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

export interface Slot {
  moduleCode: string;
  lessonType: string;
  classNo: string;
  day: string;
  startMinutes: number;
  endMinutes: number;
  start: string; // "0900"
  end: string;
  venue: string;
  /** Day numbers (see calendar.ts) on which this slot happens. */
  days: Set<number>;
}

export function toMinutes(hhmm: string): number {
  if (!/^\d{4}$/.test(hhmm)) throw new ToolError(`Time must look like 0900, got "${hhmm}".`);
  return Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(2));
}

function dayIndex(name: string): number {
  const i = WEEKDAYS.indexOf(name as (typeof WEEKDAYS)[number]);
  if (i < 0) throw new ToolError(`Unknown weekday "${name}" in the lesson data.`);
  return i;
}

/** NUSMods week numbers skip Recess Week in the two main semesters: week 7 of the data is calendar week 8. */
function calendarWeek(n: number, semester: number): number {
  return semester <= 2 && n >= 7 ? n + 1 : n;
}

/** Every calendar day a lesson runs on. `semStart` is the Monday that starts the semester or term. */
export function occurrenceDays(lesson: Lesson, semester: number, semStart: number): Set<number> {
  const offset = dayIndex(lesson.day);
  const out = new Set<number>();
  const weeks = lesson.weeks;

  if (Array.isArray(weeks) || weeks.weeks) {
    const list = Array.isArray(weeks) ? weeks : weeks.weeks!;
    for (const n of list) out.add(semStart + (calendarWeek(n, semester) - 1) * 7 + offset);
    return out;
  }

  const last = isoToDay(weeks.end);
  const step = (weeks.weekInterval ?? 1) * 7;
  for (let monday = mondayOnOrBefore(isoToDay(weeks.start)); monday <= last; monday += step) out.add(monday + offset);
  return out;
}

export function semesterStartFor(mod: ModuleData, semester: number): number {
  const startYear = parseAcadYear(mod.acadYear);
  if (semester < 1 || semester > 4) throw new ToolError(`Semester must be 1 to 4, got ${semester}.`);
  return semesterStartDay(startYear, semester as SemesterNumber);
}

/** All slots of one module in one semester, grouped by lesson type then class number. */
export function slotsOf(mod: ModuleData, semester: number): Slot[] {
  const sem = mod.semesterData.find((s) => s.semester === semester);
  const start = semesterStartFor(mod, semester);
  return (sem?.timetable ?? []).map((lesson) => ({
    moduleCode: mod.moduleCode,
    lessonType: lesson.lessonType,
    classNo: lesson.classNo,
    day: lesson.day,
    startMinutes: toMinutes(lesson.startTime),
    endMinutes: toMinutes(lesson.endTime),
    start: lesson.startTime,
    end: lesson.endTime,
    venue: lesson.venue,
    days: occurrenceDays(lesson, semester, start),
  }));
}

/** First shared day on which the two slots overlap in time, or null when they never clash. */
export function firstClashDay(a: Slot, b: Slot): number | null {
  if (a.startMinutes >= b.endMinutes || b.startMinutes >= a.endMinutes) return null;
  const [small, large] = a.days.size <= b.days.size ? [a.days, b.days] : [b.days, a.days];
  let first: number | null = null;
  for (const d of small) if (large.has(d) && (first === null || d < first)) first = d;
  return first;
}

export function clashCount(a: Slot, b: Slot): number {
  if (a.startMinutes >= b.endMinutes || b.startMinutes >= a.endMinutes) return 0;
  let n = 0;
  for (const d of a.days) if (b.days.has(d)) n += 1;
  return n;
}

export const slotLabel = (s: Slot) => `${s.moduleCode} ${s.lessonType} ${s.classNo}`;
