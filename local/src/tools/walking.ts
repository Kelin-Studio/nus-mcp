import { z } from "zod";
import type { VenueMap } from "../types.js";
import { defineTool, ToolError } from "./define.js";

const EARTH_RADIUS_M = 6_371_000;
/** Paths are not straight lines: campus walkways add about 30 percent. */
const DETOUR = 1.3;
/** 5 km/h. */
const METRES_PER_MINUTE = 83.33;
const MAX_SUGGESTIONS = 5;

export interface Point {
  lat: number;
  lng: number;
}

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great circle distance in metres. */
export function haversine(a: Point, b: Point): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

export function walkingMinutes(straightMetres: number): number {
  return Math.ceil((straightMetres * DETOUR) / METRES_PER_MINUTE);
}

interface Resolved {
  label: string;
  point: Point;
}

function resolve(place: string | Point, venues: VenueMap): Resolved {
  if (typeof place !== "string") return { label: `${place.lat}, ${place.lng}`, point: place };

  const wanted = place.trim().toUpperCase();
  const code = Object.keys(venues).find((c) => c.toUpperCase() === wanted);
  const loc = code ? venues[code]?.location : undefined;
  if (code && loc?.x !== undefined && loc.y !== undefined) return { label: code, point: { lat: loc.y, lng: loc.x } };

  if (code) throw new ToolError(`NUSMods has no map position for ${code}.`);
  const suggestions = Object.keys(venues)
    .filter((c) => c.toUpperCase().includes(wanted) || wanted.includes(c.toUpperCase()))
    .slice(0, MAX_SUGGESTIONS);
  throw new ToolError(`Unknown venue "${place}".`, { suggestions });
}

const placeSchema = z.union([z.string(), z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })]);

export const walkingTime = defineTool({
  name: "walking_time",
  title: "Walking time between NUS venues",
  description:
    "Estimate the walking time between two NUS venues, for example from LT17 to COM1-0210, or between two coordinates. A straight line distance plus a 30 percent allowance for paths, at 5 km/h. It is an estimate, not a routed walk. Venue positions from NUSMods.",
  openWorld: true,
  shape: {
    from: placeSchema.describe("A NUSMods venue code such as LT17, or {lat, lng}."),
    to: placeSchema.describe("A NUSMods venue code such as COM1-0210, or {lat, lng}."),
  },
  async run({ from, to }, deps) {
    const needsVenues = typeof from === "string" || typeof to === "string";
    const venues = needsVenues ? await deps.fetchVenues() : {};
    const a = resolve(from, venues);
    const b = resolve(to, venues);
    const straight = haversine(a.point, b.point);
    return {
      from: a.label,
      to: b.label,
      straightLineMetres: Math.round(straight),
      walkingMinutes: walkingMinutes(straight),
      note: "Estimate: straight line distance x 1.3 at 5 km/h. Allow extra for stairs, lifts and covered links.",
    };
  },
});
