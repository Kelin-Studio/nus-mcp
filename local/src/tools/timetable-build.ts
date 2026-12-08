import { z } from "zod";
import { singaporeDay, weekInfo } from "../calendar.js";
import { WEEKDAYS, firstClashDay, slotsOf, toMinutes, type Slot } from "../timetable.js";
import { defineTool, ToolError } from "./define.js";

const BEAM_WIDTH = 50;
const CLASH_PENALTY = 1000;
const FREE_DAY_PENALTY = 500;
const BOUND_PENALTY = 200;
const DAY_PENALTY = 10;
const GAP_DIVISOR = 10;

/** One way to attend one lesson type of one module: every slot of one class number. */
interface Option {
  moduleCode: string;
  lessonType: string;
  classNo: string;
  slots: Slot[];
}

interface State {
  picked: Option[];
  slots: Slot[];
  clashes: number;
  /** Penalties for breaking free days and time limits. */
  rules: number;
}

interface Limits {
  freeDays: Set<string>;
  earliest: number | null;
  latest: number | null;
}

function groupOptions(slots: Slot[]): Option[][] {
  const groups = new Map<string, Map<string, Option>>();
  for (const s of slots) {
    const key = `${s.moduleCode}|${s.lessonType}`;
    const classes = groups.get(key) ?? new Map<string, Option>();
    const option = classes.get(s.classNo) ?? { moduleCode: s.moduleCode, lessonType: s.lessonType, classNo: s.classNo, slots: [] };
    option.slots.push(s);
    classes.set(s.classNo, option);
    groups.set(key, classes);
  }
  return [...groups.values()].map((classes) => [...classes.values()]).sort((a, b) => a.length - b.length);
}

function rulePenalty(slot: Slot, limits: Limits): number {
  let p = 0;
  if (limits.freeDays.has(slot.day)) p += FREE_DAY_PENALTY;
  if (limits.earliest !== null && slot.startMinutes < limits.earliest) p += BOUND_PENALTY;
  if (limits.latest !== null && slot.endMinutes > limits.latest) p += BOUND_PENALTY;
  return p;
}

/** Number of weekdays used and total waiting time between lessons on those days. */
function spread(slots: Slot[]): { days: number; gapMinutes: number } {
  const byDay = new Map<string, Slot[]>();
  for (const s of slots) byDay.set(s.day, [...(byDay.get(s.day) ?? []), s]);
  let gap = 0;
  for (const list of byDay.values()) {
    list.sort((a, b) => a.startMinutes - b.startMinutes);
    let end = list[0]!.endMinutes;
    for (const s of list.slice(1)) {
      gap += Math.max(0, s.startMinutes - end);
      end = Math.max(end, s.endMinutes);
    }
  }
  return { days: byDay.size, gapMinutes: gap };
}

function score(state: State): number {
  const { days, gapMinutes } = spread(state.slots);
  return state.clashes * CLASH_PENALTY + state.rules + days * DAY_PENALTY + gapMinutes / GAP_DIVISOR;
}

function extend(state: State, option: Option, limits: Limits): State {
  let clashes = state.clashes;
  let rules = state.rules;
  for (const s of option.slots) {
    rules += rulePenalty(s, limits);
    for (const t of state.slots) if (firstClashDay(s, t) !== null) clashes += 1;
  }
  return { picked: [...state.picked, option], slots: [...state.slots, ...option.slots], clashes, rules };
}

function parseDays(names: string[] | undefined): Set<string> {
  const out = new Set<string>();
  for (const name of names ?? []) {
    const match = WEEKDAYS.find((d) => d.toLowerCase() === name.trim().toLowerCase());
    if (!match) throw new ToolError(`Unknown weekday "${name}". Use ${WEEKDAYS.join(", ")}.`);
    out.add(match);
  }
  return out;
}

export const timetableBuild = defineTool({
  name: "timetable_build",
  title: "Build a NUS timetable with no clashes",
  description:
    "Pick a class for every lesson type of the NUS modules you list, so nothing clashes. Prefers fewer days on campus and short waits between lessons, and can keep chosen weekdays free or keep lessons inside a time window. Returns the best few timetables. Lesson data from NUSMods.",
  openWorld: true,
  shape: {
    moduleCodes: z.array(z.string()).min(1).max(10).describe("Module codes, for example [\"CS2030\", \"CS2040\", \"MA1521\"]."),
    semester: z.number().int().min(1).max(4).optional().describe("1, 2, or 3 and 4 for the Special Terms. Defaults to the current semester, or 1."),
    acadYear: z.string().optional().describe("Academic year such as 2025/2026. Defaults to the current one."),
    freeDays: z.array(z.string()).max(6).optional().describe("Weekdays to keep free if possible, for example [\"Friday\"]."),
    earliestStart: z.string().optional().describe("Earliest start time as HHMM, for example 0900."),
    latestEnd: z.string().optional().describe("Latest end time as HHMM, for example 1800."),
    maxResults: z.number().int().min(1).max(5).optional().describe("How many timetables to return. Default 3."),
  },
  async run({ moduleCodes, semester, acadYear, freeDays, earliestStart, latestEnd, maxResults }, deps) {
    const chosen = semester ?? weekInfo(singaporeDay(deps.now())).semester ?? 1;
    const limits: Limits = {
      freeDays: parseDays(freeDays),
      earliest: earliestStart ? toMinutes(earliestStart) : null,
      latest: latestEnd ? toMinutes(latestEnd) : null,
    };

    const all: Slot[] = [];
    const noLessons: string[] = [];
    const unavailable: { moduleCode: string; reason: string }[] = [];
    for (const code of moduleCodes) {
      try {
        const mod = await deps.fetchModule(code, acadYear);
        const slots = slotsOf(mod, chosen);
        if (slots.length === 0) noLessons.push(mod.moduleCode);
        else all.push(...slots);
      } catch (e) {
        if (!(e instanceof ToolError)) throw e;
        unavailable.push({ moduleCode: code.trim().toUpperCase(), reason: e.message });
      }
    }
    if (all.length === 0) throw new ToolError(`None of these modules has lessons in semester ${chosen}.`, { noLessons, unavailable });

    let beam: State[] = [{ picked: [], slots: [], clashes: 0, rules: 0 }];
    for (const group of groupOptions(all)) {
      const next = beam.flatMap((state) => group.map((option) => extend(state, option, limits)));
      next.sort((a, b) => score(a) - score(b));
      beam = next.slice(0, BEAM_WIDTH);
    }

    const timetables = beam.slice(0, maxResults ?? 3).map((state) => {
      const { days, gapMinutes } = spread(state.slots);
      return {
        score: Math.round(score(state) * 10) / 10,
        clashes: state.clashes,
        daysUsed: days,
        waitingMinutes: gapMinutes,
        selection: state.picked.map((o) => ({
          moduleCode: o.moduleCode,
          lessonType: o.lessonType,
          classNo: o.classNo,
          slots: o.slots.map((s) => ({ day: s.day, start: s.start, end: s.end, venue: s.venue })),
        })),
      };
    });

    return { semester: chosen, clashFree: timetables[0]?.clashes === 0, timetables, noLessons, unavailable };
  },
});
