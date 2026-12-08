import { acadYearString, academicYearStart, singaporeDay } from "./calendar.js";
import { ToolError } from "./tools/define.js";
import type { Deps, ModuleData, VenueMap } from "./types.js";

/** NUSMods publishes its data as static JSON, free to read. These calls go straight to NUSMods and GitHub. */
const API = "https://api.nusmods.com/v2";
const VENUES_URL = "https://raw.githubusercontent.com/nusmodifications/nusmods/master/website/src/data/venues.json";

/** NUSMods paths write the year with a hyphen ("2025-2026"), while the tools say "2025/2026". */
export function moduleUrl(acadYear: string, code: string): string {
  return `${API}/${acadYear.replace("/", "-")}/modules/${code}.json`;
}

async function getJson<T>(url: string): Promise<{ status: number; body?: T }> {
  const res = await fetch(url, { headers: { accept: "application/json", "user-agent": "nus-mcp (open source, github.com/Kelin-Studio/nus-mcp)" } });
  if (res.status === 404) return { status: 404 };
  if (!res.ok) throw new ToolError(`NUSMods answered ${res.status} for ${url}`);
  return { status: res.status, body: (await res.json()) as T };
}

/**
 * Fetch one module. Without `acadYear` it tries the current academic year and then the one before,
 * because NUSMods publishes a year's data some weeks after the year begins.
 */
export async function fetchModule(code: string, acadYear?: string, now: Date = new Date()): Promise<ModuleData> {
  const upper = code.trim().toUpperCase();
  const startYear = academicYearStart(singaporeDay(now));
  const years = acadYear ? [acadYear] : [acadYearString(startYear), acadYearString(startYear - 1)];
  for (const year of years) {
    const { body } = await getJson<ModuleData>(moduleUrl(year, upper));
    if (body) return body;
  }
  throw new ToolError(`No NUSMods data for module ${upper} in ${years.join(" or ")}. Check the code.`);
}

let venuesCache: Promise<VenueMap> | undefined;

/** The venue list changes rarely, so one process reads it once. */
export function fetchVenues(): Promise<VenueMap> {
  venuesCache ??= getJson<VenueMap>(VENUES_URL).then(({ body }) => {
    if (!body) throw new ToolError("The NUSMods venue list could not be read.");
    return body;
  });
  venuesCache.catch(() => {
    venuesCache = undefined;
  });
  return venuesCache;
}

export function liveDeps(): Deps {
  return {
    fetchModule: (code, acadYear) => fetchModule(code, acadYear),
    fetchVenues,
    now: () => new Date(),
  };
}
