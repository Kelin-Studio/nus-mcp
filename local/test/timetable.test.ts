import { describe, expect, it } from "vitest";
import { dayToIso, isoToDay, semesterStartDay } from "../src/calendar.js";
import { occurrenceDays, slotsOf, toMinutes } from "../src/timetable.js";
import { ToolError } from "../src/tools/define.js";
import type { Lesson, ModuleData } from "../src/types.js";
import { call } from "./fixtures.js";

const monday = (weeks: Lesson["weeks"]): Lesson => ({
  classNo: "1",
  lessonType: "Lecture",
  day: "Monday",
  startTime: "0900",
  endTime: "1000",
  weeks,
  venue: "LT17",
});

const dates = (days: Set<number>) => [...days].sort((a, b) => a - b).map(dayToIso);

describe("toMinutes", () => {
  it("turns HHMM into minutes after midnight", () => {
    expect(toMinutes("0900")).toBe(540);
    expect(toMinutes("1830")).toBe(1110);
  });

  it("rejects anything that is not four digits", () => {
    expect(() => toMinutes("9am")).toThrow(ToolError);
  });
});

describe("occurrenceDays", () => {
  const start = semesterStartDay(2025, 1);

  it("skips Recess Week: week 7 of the data is the week after recess", () => {
    expect(dates(occurrenceDays(monday([6, 7]), 1, start))).toEqual(["2025-09-15", "2025-09-29"]);
  });

  it("does not skip a week in the Special Terms", () => {
    const stStart = isoToDay("2026-05-18");
    expect(dates(occurrenceDays(monday([7]), 3, stStart))).toEqual(["2026-06-29"]);
  });

  it("walks a date range in steps of the week interval", () => {
    const range = { start: "2025-08-11", end: "2025-09-08", weekInterval: 2 };
    expect(dates(occurrenceDays(monday(range), 1, start))).toEqual(["2025-08-11", "2025-08-25", "2025-09-08"]);
  });

  it("puts a lesson on the weekday it names", () => {
    const friday = { ...monday([1]), day: "Friday" };
    expect(dates(occurrenceDays(friday, 1, start))).toEqual(["2025-08-15"]);
  });
});

describe("slotsOf", () => {
  const mod: ModuleData = {
    acadYear: "2025/2026",
    moduleCode: "TEST1000",
    title: "Test",
    semesterData: [{ semester: 1, timetable: [monday([1])] }, { semester: 2 }],
  };

  it("builds slots for the semester asked for", () => {
    const slots = slotsOf(mod, 1);
    expect(slots).toHaveLength(1);
    expect(slots[0]).toMatchObject({ moduleCode: "TEST1000", startMinutes: 540, endMinutes: 600, day: "Monday" });
  });

  it("returns nothing for a semester without a timetable", () => {
    expect(slotsOf(mod, 2)).toEqual([]);
    expect(slotsOf(mod, 3)).toEqual([]);
  });
});

describe("timetable_clash_check tool", () => {
  const lecture = (moduleCode: string, classNo: string) => ({ moduleCode, lessons: [{ lessonType: "Lecture", classNo }] });

  it("treats odd-week and even-week lessons at the same hour as clash free", async () => {
    const out = await call("timetable_clash_check", { selections: [lecture("AAA1000", "1"), lecture("BBB2000", "1")], semester: 1 });
    expect(out.clashFree).toBe(true);
    expect(out.lessonsChecked).toBe(2);
    expect(out.clashes).toEqual([]);
  });

  it("reports the first shared date and how many days overlap", async () => {
    const out = await call("timetable_clash_check", { selections: [lecture("AAA1000", "1"), lecture("BBB2000", "2")], semester: 1 });
    expect(out.clashFree).toBe(false);
    expect(out.clashes).toHaveLength(1);
    expect(out.clashes[0]).toMatchObject({ day: "Monday", firstDate: "2025-08-11", sharedDays: 7 });
  });

  it("matches lesson types ignoring case", async () => {
    const out = await call("timetable_clash_check", {
      selections: [{ moduleCode: "AAA1000", lessons: [{ lessonType: "lecture", classNo: "1" }] }],
      semester: 1,
    });
    expect(out.lessonsChecked).toBe(1);
    expect(out.unmatched).toEqual([]);
  });

  it("lists lessons that do not exist", async () => {
    const out = await call("timetable_clash_check", {
      selections: [{ moduleCode: "AAA1000", lessons: [{ lessonType: "Laboratory", classNo: "1" }] }],
      semester: 1,
    });
    expect(out.clashFree).toBe(false);
    expect(out.unmatched).toHaveLength(1);
    expect(out.unmatched[0].lessonType).toBe("Laboratory");
  });

  it("fails clearly when the module has no lessons that semester", async () => {
    await expect(call("timetable_clash_check", { selections: [lecture("AAA1000", "1")], semester: 2 })).rejects.toThrow("no lessons in semester 2");
  });
});

describe("timetable_build tool", () => {
  it("picks classes that do not clash", async () => {
    const out = await call("timetable_build", { moduleCodes: ["AAA1000", "BBB2000"], semester: 1 });
    expect(out.clashFree).toBe(true);
    const best = out.timetables[0];
    expect(best.clashes).toBe(0);
    const pick = (moduleCode: string, lessonType: string) =>
      best.selection.find((s: { moduleCode: string; lessonType: string }) => s.moduleCode === moduleCode && s.lessonType === lessonType);
    expect(pick("BBB2000", "Lecture").classNo).toBe("1");
    expect(pick("BBB2000", "Tutorial").classNo).toBe("2");
  });

  it("puts a module it cannot find in unavailable and still builds the rest", async () => {
    const out = await call("timetable_build", { moduleCodes: ["AAA1000", "ZZZ9999"], semester: 1 });
    expect(out.unavailable).toHaveLength(1);
    expect(out.unavailable[0].moduleCode).toBe("ZZZ9999");
    expect(out.timetables.length).toBeGreaterThan(0);
  });

  it("rejects a weekday that does not exist", async () => {
    await expect(call("timetable_build", { moduleCodes: ["AAA1000"], semester: 1, freeDays: ["Funday"] })).rejects.toThrow('Unknown weekday "Funday"');
  });

  it("fails when no module has lessons that semester", async () => {
    await expect(call("timetable_build", { moduleCodes: ["AAA1000"], semester: 2 })).rejects.toThrow("None of these modules has lessons in semester 2");
  });
});
