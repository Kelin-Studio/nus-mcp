import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { UpstreamError, cached, getJson } from "../upstream";
import { READ_ONLY, clip, errorMessage, fail, norm, ok, tokens, type Ctx } from "./shared";

interface ModuleListItem {
  moduleCode: string;
  title: string;
  semesters: number[];
}

const HOUR = 3_600_000;

/** NUS academic year starts in August. "2026-2027" runs from Aug 2026 to Jul 2027. */
export function academicYearFor(now: Date): string {
  const y = now.getUTCFullYear();
  const start = now.getUTCMonth() >= 7 ? y : y - 1;
  return `${start}-${start + 1}`;
}

function previousYear(ay: string): string {
  const start = Number(ay.slice(0, 4)) - 1;
  return `${start}-${start + 1}`;
}

async function loadList(ctx: Ctx): Promise<{ ay: string; list: ModuleListItem[] }> {
  const current = academicYearFor(ctx.now());
  return cached("modules:list", 6 * HOUR, async () => {
    for (const ay of [current, previousYear(current)]) {
      try {
        const list = await getJson<ModuleListItem[]>(`${ctx.config.nusmodsApi}/${ay}/moduleList.json`, { timeoutMs: 20000 });
        if (Array.isArray(list) && list.length > 0) return { ay, list };
      } catch (err) {
        if (!(err instanceof UpstreamError && err.status === 404)) throw err;
      }
    }
    throw new UpstreamError("NUSMods has no module list for this academic year yet.");
  });
}

export function searchList(list: ModuleListItem[], query: string, semester?: number, level?: number): ModuleListItem[] {
  const toks = tokens(query);
  const q = norm(query);
  const scored: { m: ModuleListItem; score: number }[] = [];
  for (const m of list) {
    if (semester && !m.semesters.includes(semester)) continue;
    if (level) {
      const digit = /\d/.exec(m.moduleCode)?.[0];
      if (digit !== String(Math.floor(level / 1000))) continue;
    }
    const code = norm(m.moduleCode);
    const title = m.title.toLowerCase();
    let score = 0;
    if (code === q) score = 1000;
    else if (code.startsWith(q) && q.length >= 2) score = 500;
    else if (toks.length > 0 && toks.every((t) => title.includes(t) || code.includes(t))) score = 100 - Math.min(title.length, 80) / 2;
    if (score > 0) scored.push({ m, score });
  }
  return scored.sort((a, b) => b.score - a.score || a.m.moduleCode.localeCompare(b.m.moduleCode)).map((s) => s.m);
}

interface RawLesson {
  classNo?: string;
  lessonType?: string;
  day?: string;
  startTime?: string;
  endTime?: string;
  venue?: string;
  weeks?: unknown;
  size?: number;
}

interface RawModule {
  moduleCode: string;
  title: string;
  description?: string;
  moduleCredit?: string;
  department?: string;
  faculty?: string;
  prerequisite?: string;
  preclusion?: string;
  corequisite?: string;
  workload?: number[] | string;
  attributes?: Record<string, boolean>;
  semesterData?: { semester: number; examDate?: string; examDuration?: number; timetable?: RawLesson[] }[];
}

const MODULE_CODE = /^[A-Z]{2,4}\d{4}[A-Z]{0,2}$/;
const WORKLOAD_LABELS = ["lecture", "tutorial", "laboratory", "projectOrFieldwork", "selfStudy"];

export function presentModule(m: RawModule, ay: string, semester?: number) {
  const workload = Array.isArray(m.workload) ? Object.fromEntries(m.workload.map((h, i) => [WORKLOAD_LABELS[i] ?? `part${i + 1}`, h])) : (m.workload ?? null);
  const semesters = (m.semesterData ?? []).map((s) => {
    const base: Record<string, unknown> = { semester: s.semester, examDate: s.examDate ?? null, examDurationMinutes: s.examDuration ?? null };
    if (semester === s.semester) {
      base.lessons = (s.timetable ?? []).map((l) => ({
        classNo: l.classNo ?? null,
        type: l.lessonType ?? null,
        day: l.day ?? null,
        start: l.startTime ?? null,
        end: l.endTime ?? null,
        venue: l.venue ?? null,
        weeks: l.weeks ?? null,
        size: l.size ?? null,
      }));
    }
    return base;
  });
  return {
    code: m.moduleCode,
    title: m.title,
    academicYear: ay.replace("-", "/"),
    moduleCredits: m.moduleCredit ? Number(m.moduleCredit) : null,
    department: m.department ?? null,
    faculty: m.faculty ?? null,
    description: m.description ? clip(m.description.replace(/\s+/g, " ").trim(), 1200) : null,
    prerequisite: m.prerequisite ?? null,
    preclusion: m.preclusion ?? null,
    corequisite: m.corequisite ?? null,
    workloadHoursPerWeek: workload,
    attributes: m.attributes ? Object.keys(m.attributes).filter((k) => m.attributes?.[k]) : [],
    semesters,
    url: `https://nusmods.com/courses/${m.moduleCode}`,
    source: "NUSMods (nusmods.com)",
  };
}

export function registerModules(server: McpServer, ctx: Ctx): void {
  server.registerTool(
    "search_modules",
    {
      title: "Search NUS modules",
      description:
        "Search NUS modules by code or title (for example 'CS1010', 'CS20', 'machine learning'). Returns code, title and the semesters it is offered in. Data from NUSMods for the current academic year.",
      inputSchema: {
        query: z.string().min(1).max(100).describe("Module code, code prefix or words from the title"),
        semester: z.number().int().min(1).max(4).optional().describe("Only modules offered in this semester (1, 2, or special terms 3 and 4)"),
        level: z.number().int().min(1000).max(6000).optional().describe("Only modules of this level, e.g. 2000"),
        limit: z.number().int().min(1).max(25).optional().describe("Maximum results, default 10"),
      },
      annotations: READ_ONLY,
    },
    async ({ query, semester, level, limit }) => {
      try {
        const { ay, list } = await loadList(ctx);
        const hits = searchList(list, query, semester, level);
        const max = limit ?? 10;
        return ok({
          academicYear: ay.replace("-", "/"),
          totalMatches: hits.length,
          modules: hits.slice(0, max).map((m) => ({ code: m.moduleCode, title: m.title, semesters: m.semesters, url: `https://nusmods.com/courses/${m.moduleCode}` })),
          source: "NUSMods (nusmods.com)",
        });
      } catch (err) {
        return fail(errorMessage(err));
      }
    },
  );

  server.registerTool(
    "get_module",
    {
      title: "Get an NUS module",
      description:
        "Full details of one NUS module from NUSMods: title, modular credits, description, prerequisites, preclusions, workload, and exam date per semester. Pass a semester to also get the class timetable (lessons, days, times, venues).",
      inputSchema: {
        code: z.string().min(6).max(10).describe("Module code, e.g. 'CS1010', 'MA1521', 'GEA1000'"),
        semester: z.number().int().min(1).max(4).optional().describe("Include the lesson timetable for this semester"),
      },
      annotations: READ_ONLY,
    },
    async ({ code, semester }) => {
      try {
        const c = code.trim().toUpperCase();
        if (!MODULE_CODE.test(c)) return fail(`'${code}' is not a module code. Codes look like CS1010 or GEA1000. Use search_modules to look one up.`);
        const { ay } = await loadList(ctx);
        const raw = await cached(`modules:${ay}:${c}`, 6 * HOUR, () => getJson<RawModule>(`${ctx.config.nusmodsApi}/${ay}/modules/${c}.json`, { timeoutMs: 20000 }));
        return ok(presentModule(raw, ay, semester));
      } catch (err) {
        if (err instanceof UpstreamError && err.status === 404) return fail(`No module ${code.toUpperCase()} in the current academic year. Use search_modules to find the right code.`);
        return fail(errorMessage(err));
      }
    },
  );
}
