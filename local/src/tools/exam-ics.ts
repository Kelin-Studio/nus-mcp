import { z } from "zod";
import { weekInfo, singaporeDay } from "../calendar.js";
import type { ModuleData } from "../types.js";
import { defineTool, ToolError } from "./define.js";

const SGT_OFFSET_MS = 8 * 3_600_000;
const DEFAULT_EXAM_MINUTES = 120;
const MAX_LINE = 75;

export interface Exam {
  moduleCode: string;
  title: string;
  semester: number;
  /** Singapore time, for reading. */
  date: string;
  start: string;
  end: string;
  durationMinutes: number;
}

interface ExamEvent extends Exam {
  startUtc: Date;
  endUtc: Date;
  acadYear: string;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** 20260428T090000Z */
export function icsUtc(d: Date): string {
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

function sgt(d: Date): { date: string; time: string } {
  const s = new Date(d.getTime() + SGT_OFFSET_MS);
  return { date: `${s.getUTCFullYear()}-${pad(s.getUTCMonth() + 1)}-${pad(s.getUTCDate())}`, time: `${pad(s.getUTCHours())}:${pad(s.getUTCMinutes())}` };
}

export function escapeText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** RFC 5545: lines longer than 75 characters continue on the next line after a single space. */
export function foldLine(line: string): string {
  if (line.length <= MAX_LINE) return line;
  const parts = [line.slice(0, MAX_LINE)];
  for (let i = MAX_LINE; i < line.length; i += MAX_LINE - 1) parts.push(` ${line.slice(i, i + MAX_LINE - 1)}`);
  return parts.join("\r\n");
}

export function buildCalendar(events: ExamEvent[], stamp: Date): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Kelin Studio//nus-mcp//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const e of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.moduleCode}-${e.acadYear.replace("/", "-")}-s${e.semester}@nus-mcp`,
      `DTSTAMP:${icsUtc(stamp)}`,
      `DTSTART:${icsUtc(e.startUtc)}`,
      `DTEND:${icsUtc(e.endUtc)}`,
      `SUMMARY:${escapeText(`${e.moduleCode} exam`)}`,
      `DESCRIPTION:${escapeText(`${e.moduleCode} ${e.title}. Final examination, AY ${e.acadYear} semester ${e.semester}. Check the official timetable before relying on this.`)}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

function toEvent(mod: ModuleData, semester: number): ExamEvent | null {
  const sem = mod.semesterData.find((s) => s.semester === semester);
  if (!sem?.examDate) return null;
  const startUtc = new Date(sem.examDate);
  const durationMinutes = sem.examDuration ?? DEFAULT_EXAM_MINUTES;
  const endUtc = new Date(startUtc.getTime() + durationMinutes * 60_000);
  const start = sgt(startUtc);
  return { moduleCode: mod.moduleCode, title: mod.title, semester, date: start.date, start: start.time, end: sgt(endUtc).time, durationMinutes, startUtc, endUtc, acadYear: mod.acadYear };
}

export const examIcsExport = defineTool({
  name: "exam_ics_export",
  title: "NUS exam timetable as a calendar file",
  description:
    "Turn the final exam dates of NUS modules into an .ics calendar file you can import into Google Calendar, Apple Calendar or Outlook. Also lists the exams in Singapore time and which modules have no final exam. Data from NUSMods.",
  openWorld: true,
  shape: {
    moduleCodes: z.array(z.string()).min(1).max(20).describe("Module codes, for example [\"CS1010\", \"MA1521\"]."),
    semester: z.number().int().min(1).max(4).optional().describe("1, 2, or 3 and 4 for the Special Terms. Defaults to the current semester, or 1."),
    acadYear: z.string().optional().describe("Academic year such as 2025/2026. Defaults to the current one."),
  },
  async run({ moduleCodes, semester, acadYear }, deps) {
    const chosen = semester ?? weekInfo(singaporeDay(deps.now())).semester ?? 1;
    const events: ExamEvent[] = [];
    const noExam: string[] = [];
    const unavailable: { moduleCode: string; reason: string }[] = [];

    for (const code of moduleCodes) {
      try {
        const mod = await deps.fetchModule(code, acadYear);
        const event = toEvent(mod, chosen);
        if (event) events.push(event);
        else noExam.push(mod.moduleCode);
      } catch (e) {
        if (!(e instanceof ToolError)) throw e;
        unavailable.push({ moduleCode: code.trim().toUpperCase(), reason: e.message });
      }
    }

    events.sort((a, b) => a.startUtc.getTime() - b.startUtc.getTime());
    const exams: Exam[] = events.map((e) => ({
      moduleCode: e.moduleCode,
      title: e.title,
      semester: e.semester,
      date: e.date,
      start: e.start,
      end: e.end,
      durationMinutes: e.durationMinutes,
    }));
    return { semester: chosen, exams, noExam, unavailable, ics: events.length ? buildCalendar(events, deps.now()) : null };
  },
});
