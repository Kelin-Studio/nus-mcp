import { describe, expect, it } from "vitest";
import { dayOfWeek, dayToIso, isoToDay, semesterStartDay, weekInfo } from "../src/calendar.js";
import { call } from "./fixtures.js";

const info = (iso: string) => weekInfo(isoToDay(iso));

describe("date helpers", () => {
  it("round-trips ISO dates", () => {
    expect(dayToIso(isoToDay("2025-08-11"))).toBe("2025-08-11");
    expect(dayToIso(isoToDay("2024-02-29"))).toBe("2024-02-29");
  });

  it("knows the weekday", () => {
    expect(dayOfWeek(isoToDay("2025-08-11"))).toBe(1);
    expect(dayOfWeek(isoToDay("2025-08-17"))).toBe(0);
  });

  it("rejects text that is not a date", () => {
    expect(() => isoToDay("next monday")).toThrow(/Expected a date like 2026-01-12/);
  });

  it("starts semesters on the published Mondays", () => {
    expect(dayToIso(semesterStartDay(2025, 1))).toBe("2025-08-11");
    expect(dayToIso(semesterStartDay(2025, 2))).toBe("2026-01-12");
  });
});

describe("academic calendar", () => {
  it("counts instructional weeks in semester 1", () => {
    const w = info("2025-08-11");
    expect(w.semester).toBe(1);
    expect(w.weekNumber).toBe(1);
  });

  it("marks recess week and numbers the week after it from 7", () => {
    const recess = info("2025-09-22");
    expect(recess.semester).toBe(1);
    expect(recess.weekNumber).toBeNull();
    expect(recess.label).toBe("Semester 1, Recess Week");
    expect(info("2025-09-29").weekNumber).toBe(7);
  });

  it("marks reading and examination weeks", () => {
    expect(info("2025-11-17").label).toContain("Reading");
    expect(info("2025-11-24").label).toContain("Examination");
  });

  it("starts semester 2 in January", () => {
    const w = info("2026-01-12");
    expect(w.semester).toBe(2);
    expect(w.weekNumber).toBe(1);
    expect(info("2026-02-23").label).toBe("Semester 2, Recess Week");
  });

  it("finds the Special Terms after semester 2", () => {
    const w = info("2026-07-20");
    expect(w.semester).toBeNull();
    expect(w.label).toContain("Week 5");
  });

  it("rolls over to the next academic year in August", () => {
    expect(info("2026-08-03").label).toBe("Orientation Week");
    const w = info("2026-08-10");
    expect(w.semester).toBe(1);
    expect(w.weekNumber).toBe(1);
  });

  it("is a vacation between the exam weeks and the next semester", () => {
    expect(info("2025-12-08").semester).toBeNull();
  });
});

describe("academic_week tool", () => {
  it("answers for a given date", async () => {
    const out = await call("academic_week", { date: "2025-09-22" });
    expect(out.label).toBe("Semester 1, Recess Week");
  });

  it("uses the clock, in Singapore time, when no date is given", async () => {
    const out = await call("academic_week", {});
    expect(out.semester).toBe(1);
    expect(out.weekNumber).toBe(4);
  });
});
