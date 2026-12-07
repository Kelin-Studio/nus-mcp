import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import places from "../data/places.json";
import { cached, getJson } from "../upstream";
import { loadStops, resolveStop } from "./bus";
import { READ_ONLY, errorMessage, fail, mapsPlaceLink, norm, ok, tokens, type Ctx } from "./shared";

export type Category = "lecture-room" | "canteen" | "printer" | "sports";

export interface Venue {
  id: string;
  name: string;
  code?: string;
  category: Category;
  detail: string;
  building?: string;
  floor?: number;
  lat: number;
  lng: number;
  hours?: string;
  details?: string;
}

interface NusModsVenue {
  roomName?: string;
  floor?: number;
  location?: { x?: number; y?: number };
}

const DAY = 86_400_000;

const ownPlaces: Venue[] = (places as { id: string; name: string; category: string; area?: string; lat: number; lng: number; hours?: string; details?: string }[]).map((p) => ({
  id: p.id,
  name: p.name,
  category: p.category.startsWith("sports") ? "sports" : (p.category as Category),
  detail: p.category.startsWith("sports") ? p.category.replace("sports-", "") : p.category,
  building: p.area || undefined,
  lat: p.lat,
  lng: p.lng,
  hours: p.hours || undefined,
  details: p.details || undefined,
}));

export async function loadVenues(ctx: Ctx): Promise<Venue[]> {
  const rooms = await cached("venues:nusmods", DAY, async () => {
    try {
      const data = await getJson<Record<string, NusModsVenue>>(ctx.config.nusmodsVenuesUrl, { timeoutMs: 20000 });
      return Object.entries(data)
        .filter(([, v]) => typeof v.location?.x === "number" && typeof v.location?.y === "number")
        .map(
          ([code, v]): Venue => ({
            id: `room-${norm(code)}`,
            name: v.roomName && v.roomName !== code ? `${v.roomName} (${code})` : code,
            code,
            category: "lecture-room",
            detail: "lecture-room",
            building: code.split("-")[0],
            floor: v.floor,
            lat: v.location?.y as number,
            lng: v.location?.x as number,
          }),
        );
    } catch {
      return [] as Venue[];
    }
  });
  return [...ownPlaces, ...rooms];
}

const SYNONYMS: Record<string, Category> = {
  canteen: "canteen",
  canteens: "canteen",
  food: "canteen",
  eat: "canteen",
  hawker: "canteen",
  printer: "printer",
  printers: "printer",
  printing: "printer",
  print: "printer",
  gym: "sports",
  swim: "sports",
  swimming: "sports",
  pool: "sports",
  badminton: "sports",
  sports: "sports",
  lt: "lecture-room",
  lecture: "lecture-room",
  seminar: "lecture-room",
  tutorial: "lecture-room",
};

export interface Scored {
  venue: Venue;
  score: number;
}

export function scoreVenues(venues: Venue[], query: string, category: Category | "any"): Scored[] {
  const toks = tokens(query);
  const q = norm(query);
  const out: Scored[] = [];
  for (const v of venues) {
    if (category !== "any" && v.category !== category) continue;
    const hay = norm(`${v.code ?? ""} ${v.name} ${v.building ?? ""} ${v.detail} ${v.details ?? ""} ${v.category}`);
    const hayTokens = tokens(`${v.code ?? ""} ${v.name} ${v.building ?? ""} ${v.detail} ${v.details ?? ""}`);
    let score = 0;
    let matched = true;
    for (const t of toks) {
      const synonym = SYNONYMS[t];
      if (synonym && synonym === v.category) {
        score += 10;
      } else if (hayTokens.includes(t)) {
        score += 20;
      } else if (hay.includes(norm(t))) {
        score += 8;
      } else {
        matched = false;
        break;
      }
    }
    if (!matched) continue;
    if (v.code && norm(v.code) === q) score += 100;
    else if (v.code && norm(v.code).startsWith(q) && q.length >= 3) score += 40;
    if (norm(v.name) === q) score += 60;
    else if (norm(v.name).startsWith(q)) score += 25;
    out.push({ venue: v, score });
  }
  return out.sort((a, b) => b.score - a.score || a.venue.name.localeCompare(b.venue.name));
}

function present(v: Venue) {
  return {
    id: v.id,
    name: v.name,
    code: v.code ?? null,
    category: v.category,
    building: v.building ?? null,
    floor: v.floor ?? null,
    lat: v.lat,
    lng: v.lng,
    hours: v.hours ?? null,
    details: v.details ?? null,
    mapLink: mapsPlaceLink(v.lat, v.lng),
  };
}

interface Point {
  label: string;
  lat?: number;
  lng?: number;
  matchedAs: "coordinates" | "bus stop" | "venue" | "text";
}

const COORDS = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/;

async function resolvePoint(ctx: Ctx, text: string): Promise<Point> {
  const c = COORDS.exec(text);
  if (c) return { label: text.trim(), lat: Number(c[1]), lng: Number(c[2]), matchedAs: "coordinates" };
  const stops = await loadStops(ctx).catch(() => []);
  const stop = resolveStop(stops, text);
  if (stop.stop && stop.exact) return { label: `${stop.stop.name} bus stop`, lat: stop.stop.lat, lng: stop.stop.lng, matchedAs: "bus stop" };
  const venues = await loadVenues(ctx);
  const best = scoreVenues(venues, text, "any")[0];
  if (best && best.score >= 28) return { label: best.venue.name, lat: best.venue.lat, lng: best.venue.lng, matchedAs: "venue" };
  if (stop.stop) return { label: `${stop.stop.name} bus stop`, lat: stop.stop.lat, lng: stop.stop.lng, matchedAs: "bus stop" };
  return { label: text.trim(), matchedAs: "text" };
}

const MODES = ["walking", "transit", "driving", "bicycling"] as const;
const APPLE_FLAG: Record<(typeof MODES)[number], string> = { walking: "w", transit: "r", driving: "d", bicycling: "w" };

export function buildDirections(from: Point, to: Point, mode: (typeof MODES)[number]) {
  const place = (p: Point) => (p.lat !== undefined && p.lng !== undefined ? `${p.lat},${p.lng}` : `${p.label}, Singapore`);
  const origin = encodeURIComponent(place(from));
  const destination = encodeURIComponent(place(to));
  return {
    googleMaps: `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}&travelmode=${mode}`,
    appleMaps: `https://maps.apple.com/?saddr=${origin}&daddr=${destination}&dirflg=${APPLE_FLAG[mode]}`,
  };
}

export function registerVenues(server: McpServer, ctx: Ctx): void {
  server.registerTool(
    "search_venues",
    {
      title: "Search NUS campus venues",
      description:
        "Find places on the NUS Kent Ridge campus: lecture theatres and classrooms by code or name (for example 'LT17', 'COM1-0210', 'seminar room'), plus canteens, printing stations and sports facilities with opening hours. Returns coordinates and a map link.",
      inputSchema: {
        query: z.string().max(100).optional().describe("Name, code or kind of place, e.g. 'LT17', 'Frontier', 'printer E1', 'gym'"),
        category: z.enum(["any", "lecture-room", "canteen", "printer", "sports"]).optional().describe("Limit to one kind of place"),
        limit: z.number().int().min(1).max(25).optional().describe("Maximum results, default 8"),
      },
      annotations: READ_ONLY,
    },
    async ({ query, category, limit }) => {
      try {
        const cat = category ?? "any";
        if (!query?.trim() && cat === "any") return fail("Give a query or a category.");
        const venues = await loadVenues(ctx);
        const max = limit ?? 8;
        const scored = query?.trim()
          ? scoreVenues(venues, query, cat)
          : venues.filter((v) => v.category === cat).map((venue) => ({ venue, score: 0 }));
        return ok({
          count: Math.min(scored.length, max),
          totalMatches: scored.length,
          venues: scored.slice(0, max).map((s) => present(s.venue)),
          notes: ["Lecture room positions come from NUSMods. Canteen and sports hours are term-time guides, check the venue for changes."],
        });
      } catch (err) {
        return fail(errorMessage(err));
      }
    },
  );

  server.registerTool(
    "get_directions_link",
    {
      title: "Get a directions link between two NUS places",
      description:
        "Builds a ready-to-open Google Maps and Apple Maps directions link between two places. Each place can be a bus stop, a campus venue, coordinates ('1.2966,103.7764') or any address. It only builds links, it does not plan the route itself.",
      inputSchema: {
        from: z.string().min(1).max(120).describe("Start, e.g. 'COM3', 'LT17', 'Kent Ridge MRT'"),
        to: z.string().min(1).max(120).describe("Destination, e.g. 'UTown', 'Frontier canteen'"),
        mode: z.enum(MODES).optional().describe("Travel mode, default walking"),
      },
      annotations: READ_ONLY,
    },
    async ({ from, to, mode }) => {
      try {
        const m = mode ?? "walking";
        const [a, b] = await Promise.all([resolvePoint(ctx, from), resolvePoint(ctx, to)]);
        const links = buildDirections(a, b, m);
        const notes: string[] = [];
        for (const [name, p] of [["from", a], ["to", b]] as const) {
          if (p.matchedAs === "text") notes.push(`'${p.label}' was not found in the NUS data, so the map app will search for it as an address.`);
          else notes.push(`${name}: ${p.label} (${p.matchedAs})`);
        }
        return ok({ mode: m, from: a, to: b, googleMapsUrl: links.googleMaps, appleMapsUrl: links.appleMaps, nusMapsApp: "https://apps.apple.com/app/id6757093050", notes });
      } catch (err) {
        return fail(errorMessage(err));
      }
    },
  );
}
