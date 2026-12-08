/**
 * NUS academic calendar, worked out from one public rule so no table has to be kept up to date.
 *
 * Dates are integer day numbers (days since 1970-01-01, UTC), which keeps all week maths free of
 * time zones and daylight saving. Singapore has neither, so "today in Singapore" is now + 8 hours.
 *
 * The rule (matches the calendars NUS publishes):
 *   O          = first Monday of August of the academic year's start year (Orientation Week)
 *   Semester 1 starts O + 7 days; Semester 2 starts Semester 1 + 154 days
 *   Special Term I starts Semester 2 + 119 days; Special Term II starts Special Term I + 42 days
 *   Inside a 17 week semester: weeks 1 to 6 are instructional, week 7 is Recess, weeks 8 to 14 are
 *   instructional weeks 7 to 13, week 15 is Reading, weeks 16 and 17 are the Examination weeks.
 */

const MS_PER_DAY = 86_400_000;
const SGT_OFFSET_MS = 8 * 3_600_000;

export type SemesterNumber = 1 | 2 | 3 | 4; // 3 = Special Term I, 4 = Special Term II

export function dayNumber(year: number, month: number, day: number): number {
  return Math.floor(Date.UTC(year, month - 1, day) / MS_PER_DAY);
}

/** "2026-01-12" (or a longer ISO string) to a day number. */
export function isoToDay(iso: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) throw new Error(`Expected a date like 2026-01-12, got "${iso}"`);
  return dayNumber(Number(m[1]), Number(m[2]), Number(m[3]));
}

export function dayToIso(day: number): string {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

/** 0 = Sunday ... 6 = Saturday. */
export function dayOfWeek(day: number): number {
  return (((day + 4) % 7) + 7) % 7;
}

/** The Monday on or before this day. */
export function mondayOnOrBefore(day: number): number {
  return day - ((dayOfWeek(day) + 6) % 7);
}

/** The calendar day in Singapore at this instant. */
export function singaporeDay(now: Date): number {
  return Math.floor((now.getTime() + SGT_OFFSET_MS) / MS_PER_DAY);
}

export function firstMondayOfAugust(year: number): number {
  const aug1 = dayNumber(year, 8, 1);
  return aug1 + ((8 - dayOfWeek(aug1)) % 7);
}

/** First day (a Monday) of a semester or special term in the academic year that starts in `startYear`. */
export function semesterStartDay(startYear: number, semester: SemesterNumber): number {
  const sem1 = firstMondayOfAugust(startYear) + 7;
  const sem2 = sem1 + 154;
  if (semester === 1) return sem1;
  if (semester === 2) return sem2;
  const st1 = sem2 + 119;
  return semester === 3 ? st1 : st1 + 42;
}

/** The year an academic year starts in, for a given day. Before Orientation Week it is the previous one. */
export function academicYearStart(day: number): number {
  const year = new Date(day * MS_PER_DAY).getUTCFullYear();
  return day >= firstMondayOfAugust(year) ? year : year - 1;
}

export function acadYearString(startYear: number): string {
  return `${startYear}/${startYear + 1}`;
}

/** "2025/2026" to 2025. Throws on anything else, including years that are not consecutive. */
export function parseAcadYear(text: string): number {
  const m = /^(\d{4})\/(\d{4})$/.exec(text.trim());
  if (!m || Number(m[2]) !== Number(m[1]) + 1) throw new Error(`Academic year must look like 2025/2026, got "${text}"`);
  return Number(m[1]);
}

export type WeekType = "Orientation" | "Instructional" | "Recess" | "Reading" | "Examination" | "Vacation";

export interface WeekInfo {
  date: string;
  academicYear: string;
  semester: number | null; // 1 or 2; null for special terms, Orientation and Vacation
  term: string; // "Semester 1", "Special Term II", "Orientation", "Vacation"
  weekType: WeekType;
  weekNumber: number | null; // instructional week 1 to 13, examination week 1 or 2, special term week 1 to 6
  weekStart: string; // the Monday of that week
  label: string;
  calendar: {
    orientationWeekStart: string;
    semester1Start: string;
    semester2Start: string;
    specialTerm1Start: string;
    specialTerm2Start: string;
  };
}

function inSemester(week: number): { weekType: WeekType; weekNumber: number | null; label: string } {
  if (week <= 6) return { weekType: "Instructional", weekNumber: week, label: `Week ${week}` };
  if (week === 7) return { weekType: "Recess", weekNumber: null, label: "Recess Week" };
  if (week <= 14) return { weekType: "Instructional", weekNumber: week - 1, label: `Week ${week - 1}` };
  if (week === 15) return { weekType: "Reading", weekNumber: null, label: "Reading Week" };
  if (week <= 17) return { weekType: "Examination", weekNumber: week - 15, label: `Examination Week ${week - 15}` };
  return { weekType: "Vacation", weekNumber: null, label: "Vacation" };
}

export function weekInfo(day: number): WeekInfo {
  const startYear = academicYearStart(day);
  const orientation = firstMondayOfAugust(startYear);
  const sem1 = semesterStartDay(startYear, 1);
  const sem2 = semesterStartDay(startYear, 2);
  const base = {
    date: dayToIso(day),
    academicYear: acadYearString(startYear),
    calendar: {
      orientationWeekStart: dayToIso(orientation),
      semester1Start: dayToIso(sem1),
      semester2Start: dayToIso(sem2),
      specialTerm1Start: dayToIso(semesterStartDay(startYear, 3)),
      specialTerm2Start: dayToIso(semesterStartDay(startYear, 4)),
    },
  };
  const weekStart = (anchor: number, index: number) => dayToIso(anchor + index * 7);

  if (day < sem1) {
    return { ...base, semester: null, term: "Orientation", weekType: "Orientation", weekNumber: null, weekStart: dayToIso(orientation), label: "Orientation Week" };
  }

  const semWeek = Math.floor((day - sem1) / 7); // 0 based from Semester 1
  if (semWeek < 22) {
    const k = inSemester(semWeek + 1);
    const term = k.weekType === "Vacation" ? "Vacation" : "Semester 1";
    return {
      ...base,
      semester: k.weekType === "Vacation" ? null : 1,
      term,
      weekType: k.weekType,
      weekNumber: k.weekNumber,
      weekStart: weekStart(sem1, semWeek),
      label: k.weekType === "Vacation" ? "Vacation" : `Semester 1, ${k.label}`,
    };
  }

  const w2 = Math.floor((day - sem2) / 7); // 0 based from Semester 2
  if (w2 < 17) {
    const k = inSemester(w2 + 1);
    return { ...base, semester: 2, term: "Semester 2", weekType: k.weekType, weekNumber: k.weekNumber, weekStart: weekStart(sem2, w2), label: `Semester 2, ${k.label}` };
  }
  if (w2 < 29) {
    const first = w2 < 23;
    const term = first ? "Special Term I" : "Special Term II";
    const n = first ? w2 - 16 : w2 - 22; // weeks 1 to 6 of each special term
    return { ...base, semester: null, term, weekType: "Instructional", weekNumber: n, weekStart: weekStart(sem2, w2), label: `${term}, Week ${n}` };
  }
  return { ...base, semester: null, term: "Vacation", weekType: "Vacation", weekNumber: null, weekStart: weekStart(sem2, w2), label: "Vacation" };
}
