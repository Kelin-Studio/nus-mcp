import { describe, expect, it } from "vitest";
import { escapeText, foldLine, icsUtc } from "../src/tools/exam-ics.js";
import { call } from "./fixtures.js";

describe("ics helpers", () => {
  it("formats UTC time", () => {
    expect(icsUtc(new Date("2025-11-28T01:00:00.000Z"))).toBe("20251128T010000Z");
  });

  it("escapes the characters RFC 5545 reserves", () => {
    expect(escapeText("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne");
  });

  it("folds long lines at 75 characters with a leading space", () => {
    const folded = foldLine("X".repeat(200));
    const lines = folded.split("\r\n");
    expect(lines[0]).toHaveLength(75);
    expect(lines.slice(1).every((l) => l.startsWith(" ") && l.length <= 75)).toBe(true);
    expect(lines.join("").replace(/ /g, "")).toBe("X".repeat(200));
  });

  it("leaves short lines alone", () => {
    expect(foldLine("short")).toBe("short");
  });
});

describe("exam_ics_export tool", () => {
  it("lists exams in Singapore time, earliest first", async () => {
    const out = await call("exam_ics_export", { moduleCodes: ["AAA1000", "BBB2000"], semester: 1 });
    expect(out.exams.map((e: { moduleCode: string }) => e.moduleCode)).toEqual(["BBB2000", "AAA1000"]);
    expect(out.exams[0]).toMatchObject({ date: "2025-11-25", start: "13:00", end: "16:00", durationMinutes: 180 });
    expect(out.exams[1]).toMatchObject({ date: "2025-11-28", start: "09:00", end: "11:00", durationMinutes: 120 });
  });

  it("builds a calendar file", async () => {
    const out = await call("exam_ics_export", { moduleCodes: ["AAA1000", "BBB2000"], semester: 1 });
    expect(out.ics).toContain("BEGIN:VCALENDAR");
    expect(out.ics).toContain("DTSTART:20251125T050000Z");
    expect(out.ics).toContain("UID:AAA1000-2025-2026-s1@nus-mcp");
    expect(out.ics).toContain("SUMMARY:AAA1000 exam");
    expect(out.ics).toContain("\r\n");
    expect(out.ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(out.ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  });

  it("reports modules without an exam and modules it cannot find", async () => {
    const out = await call("exam_ics_export", { moduleCodes: ["AAA1000", "EEE1000", "ZZZ9999"], semester: 1 });
    expect(out.noExam).toEqual(["EEE1000"]);
    expect(out.unavailable).toHaveLength(1);
    expect(out.unavailable[0].moduleCode).toBe("ZZZ9999");
    expect(out.exams).toHaveLength(1);
  });

  it("returns no file when nothing has an exam", async () => {
    const out = await call("exam_ics_export", { moduleCodes: ["EEE1000"], semester: 1 });
    expect(out.ics).toBeNull();
  });

  it("defaults to the current semester", async () => {
    const out = await call("exam_ics_export", { moduleCodes: ["AAA1000"] });
    expect(out.semester).toBe(1);
  });
});
