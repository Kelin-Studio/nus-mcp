import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { cached, getJson } from "../upstream";
import { READ_ONLY, clip, errorMessage, fail, norm, ok, stripHtml, type Ctx } from "./shared";

export interface Stop {
  code: string;
  name: string;
  short: string;
  lat: number;
  lng: number;
}

interface RawStop {
  caption?: string;
  name?: string;
  LongName?: string;
  ShortName?: string;
  latitude?: number;
  longitude?: number;
}

const HOUR = 3_600_000;

export async function loadStops(ctx: Ctx): Promise<Stop[]> {
  return cached("bus:stops", 24 * HOUR, async () => {
    const data = await getJson<{ BusStopsResult?: { busstops?: RawStop[] } }>(`${ctx.config.gatewayUrl}/api/bus/busstops`);
    const raw = data.BusStopsResult?.busstops ?? [];
    return raw
      .filter((s) => s.name && typeof s.latitude === "number" && typeof s.longitude === "number")
      .map((s) => ({
        code: String(s.name),
        name: s.caption ?? s.LongName ?? String(s.name),
        short: s.ShortName ?? s.caption ?? String(s.name),
        lat: s.latitude as number,
        lng: s.longitude as number,
      }));
  });
}

export interface StopMatch {
  stop?: Stop;
  candidates: Stop[];
  exact: boolean;
}

/** Resolve a stop from its code ("COM3"), its name ("Central Library") or a part of either. */
export function resolveStop(stops: Stop[], query: string): StopMatch {
  const q = norm(query);
  if (!q) return { candidates: [], exact: false };
  const exact = stops.filter((s) => [s.code, s.name, s.short].some((v) => norm(v) === q));
  if (exact.length === 1) return { stop: exact[0], candidates: exact, exact: true };
  if (exact.length > 1) return { candidates: exact, exact: true };
  const starts = stops.filter((s) => [s.code, s.name, s.short].some((v) => norm(v).startsWith(q)));
  const pool = starts.length > 0 ? starts : stops.filter((s) => [s.code, s.name, s.short].some((v) => norm(v).includes(q)));
  if (pool.length === 1) return { stop: pool[0], candidates: pool, exact: false };
  return { candidates: pool, exact: false };
}

interface RouteInfo {
  route: string;
  description: string;
}

async function loadRoutes(ctx: Ctx): Promise<RouteInfo[]> {
  return cached("bus:routes", 24 * HOUR, async () => {
    const data = await getJson<{
      ServiceDescriptionResult?: { ServiceDescription?: { Route?: string; RouteDescription?: string }[] };
    }>(`${ctx.config.gatewayUrl}/api/bus/servicedescription`);
    return (data.ServiceDescriptionResult?.ServiceDescription ?? [])
      .filter((r) => r.Route)
      .map((r) => ({ route: String(r.Route), description: r.RouteDescription ?? "" }));
  });
}

interface RawEta {
  eta?: number | string;
  ts?: string;
  plate?: string;
  px?: string;
}

function minutesOf(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return Math.max(0, Math.round(v));
  if (typeof v === "string") {
    const t = v.trim().toLowerCase();
    if (t === "arr" || t === "arriving") return 0;
    const n = Number(t);
    if (t !== "" && Number.isFinite(n)) return Math.max(0, Math.round(n));
  }
  return null;
}

function crowding(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" || t === "-" ? null : t;
}

interface RawShuttle {
  name?: string;
  _etas?: RawEta[];
  arrivalTime?: string;
  nextArrivalTime?: string;
  arrivalTime_veh_plate?: string;
  nextArrivalTime_veh_plate?: string;
  passengers?: string;
  nextPassengers?: string;
}

export function normaliseShuttle(s: RawShuttle) {
  const etas = (s._etas ?? []).slice(0, 3).map((e) => ({
    minutes: minutesOf(e.eta),
    scheduledTime: e.ts ?? null,
    vehiclePlate: e.plate && e.plate !== "-" ? e.plate : null,
    crowding: crowding(e.px),
  }));
  const arrivals =
    etas.length > 0
      ? etas
      : [
          { minutes: minutesOf(s.arrivalTime), scheduledTime: null, vehiclePlate: s.arrivalTime_veh_plate || null, crowding: crowding(s.passengers) },
          { minutes: minutesOf(s.nextArrivalTime), scheduledTime: null, vehiclePlate: s.nextArrivalTime_veh_plate || null, crowding: crowding(s.nextPassengers) },
        ].filter((a) => a.minutes !== null);
  return { route: String(s.name ?? "?"), arrivals };
}

export function registerBus(server: McpServer, ctx: Ctx): void {
  server.registerTool(
    "list_bus_stops",
    {
      title: "List NUS shuttle bus stops",
      description:
        "List the NUS Internal Shuttle Bus stops with their codes and coordinates, optionally filtered by a word from the name or code. Use the code with get_bus_arrivals.",
      inputSchema: { query: z.string().max(80).optional().describe("Optional filter, e.g. 'library', 'utown', 'COM3'") },
      annotations: READ_ONLY,
    },
    async ({ query }) => {
      try {
        const all = await loadStops(ctx);
        const q = query ? norm(query) : "";
        const stops = q ? all.filter((s) => [s.code, s.name, s.short].some((v) => norm(v).includes(q))) : all;
        return ok({ count: stops.length, stops: stops.map((s) => ({ code: s.code, name: s.name, lat: s.lat, lng: s.lng })) });
      } catch (err) {
        return fail(errorMessage(err));
      }
    },
  );

  server.registerTool(
    "get_bus_arrivals",
    {
      title: "Get NUS shuttle bus arrivals at a stop",
      description:
        "Next arrival times (in minutes) of every NUS shuttle bus service (A1, A2, D1, D2, K, P, R1, R2 and others) at one stop, with the bus plate and crowding when known. Accepts a stop code or name, for example 'COM3' or 'Central Library'. Times come from the NUS shuttle data, refreshed every few seconds. Outside service hours it shows the next scheduled departures.",
      inputSchema: { stop: z.string().min(1).max(80).describe("Stop code or name, e.g. 'UTOWN', 'Kent Ridge MRT', 'COM3'") },
      annotations: READ_ONLY,
    },
    async ({ stop }) => {
      try {
        const stops = await loadStops(ctx);
        const match = resolveStop(stops, stop);
        if (!match.stop) {
          return fail(
            match.candidates.length > 0 ? `'${stop}' matches several stops, pick one code.` : `No NUS bus stop matches '${stop}'. Use list_bus_stops to see the codes.`,
            { candidates: match.candidates.slice(0, 10).map((s) => ({ code: s.code, name: s.name })) },
          );
        }
        const found = match.stop;
        const data = await cached(`bus:arrivals:${found.code}`, 5000, () =>
          getJson<{ ShuttleServiceResult?: { TimeStamp?: string; Timestamp?: string; shuttles?: RawShuttle[] } }>(
            `${ctx.config.gatewayUrl}/api/bus/shuttleservice?busstopname=${encodeURIComponent(found.code)}`,
          ),
        );
        const result = data.ShuttleServiceResult;
        const services = (result?.shuttles ?? []).map(normaliseShuttle).filter((s) => s.arrivals.length > 0);
        const soonest = Math.min(...services.flatMap((s) => s.arrivals.map((a) => a.minutes ?? Infinity)));
        const notes: string[] = [];
        if (services.length === 0) notes.push("No buses are listed for this stop right now.");
        else if (soonest > 60) notes.push("The next bus is more than an hour away. These are the next scheduled departures, so the service is probably not running now.");
        notes.push("Unofficial. Data from the NUS shuttle service, not affiliated with NUS.");
        return ok({
          stop: { code: found.code, name: found.name, lat: found.lat, lng: found.lng },
          asOf: result?.TimeStamp ?? result?.Timestamp ?? null,
          services,
          notes,
        });
      } catch (err) {
        return fail(errorMessage(err));
      }
    },
  );

  server.registerTool(
    "get_active_buses",
    {
      title: "Get live NUS shuttle bus positions on a route",
      description:
        "The buses running right now on one NUS shuttle route (for example A1, D2 or K), with plate, position, speed and direction. Returns an empty list when the route is not in service.",
      inputSchema: { route: z.string().min(1).max(10).describe("Route code such as 'A1', 'A2', 'D1', 'D2', 'K', 'P', 'R1', 'R2'") },
      annotations: READ_ONLY,
    },
    async ({ route }) => {
      try {
        const routes = await loadRoutes(ctx);
        const info = routes.find((r) => norm(r.route) === norm(route));
        if (!info) return fail(`Unknown route '${route}'.`, { routes: routes.map((r) => r.route) });
        const data = await cached(`bus:active:${info.route}`, 5000, () =>
          getJson<{
            ActiveBusResult?: {
              TimeStamp?: string;
              Timestamp?: string;
              activebus?: { veh_plate?: string; lat?: number; lng?: number; speed?: number; direction?: number }[];
            };
          }>(`${ctx.config.gatewayUrl}/api/bus/activebus?route_code=${encodeURIComponent(info.route)}`),
        );
        const result = data.ActiveBusResult;
        const buses = (result?.activebus ?? []).map((b) => ({
          vehiclePlate: b.veh_plate ?? null,
          lat: b.lat ?? null,
          lng: b.lng ?? null,
          speedKmh: b.speed ?? null,
          direction: b.direction === 1 ? "forward" : b.direction === 2 ? "reverse" : null,
        }));
        return ok({
          route: info.route,
          path: info.description,
          asOf: result?.TimeStamp ?? result?.Timestamp ?? null,
          count: buses.length,
          buses,
          notes: buses.length === 0 ? ["No buses are running on this route right now."] : [],
        });
      } catch (err) {
        return fail(errorMessage(err));
      }
    },
  );

  server.registerTool(
    "get_service_announcements",
    {
      title: "Get NUS shuttle bus service announcements",
      description:
        "Current NUS shuttle bus notices: live disruption banners (delays, breakdowns, diversions) and recent announcements, with the routes they affect. Returns an empty list when nothing is active.",
      inputSchema: { include_older: z.boolean().optional().describe("Also return older announcements (latest 10), not only the last 30 days") },
      annotations: READ_ONLY,
    },
    async ({ include_older }) => {
      try {
        const base = ctx.config.gatewayUrl;
        const [tickers, notices] = await Promise.allSettled([
          cached("bus:tickers", 30_000, () =>
            getJson<{
              TickerTapesResult?: {
                TickerTape?: { Message?: string; Status?: string; Priority?: string; Display_From?: string; Display_To?: string; Affected_Service_Ids?: string }[];
              };
            }>(`${base}/api/bus/tickertapes`),
          ),
          cached("bus:announcements", 5 * 60_000, () =>
            getJson<{
              AnnouncementsResult?: {
                TimeStamp?: string;
                Announcement?: { Text?: string; Status?: string; Priority?: string; Affected_Service_Ids?: string; Created_On?: string }[];
              };
            }>(`${base}/api/bus/announcements`),
          ),
        ]);
        if (tickers.status === "rejected" && notices.status === "rejected") return fail(errorMessage(tickers.reason));
        const now = ctx.now().getTime();
        const routesOf = (s?: string) => (s ? s.split(",").map((r) => r.trim()).filter(Boolean) : []);
        const live =
          tickers.status === "fulfilled"
            ? (tickers.value.TickerTapesResult?.TickerTape ?? [])
                .filter((t) => t.Status === "Enabled" && t.Message)
                .filter((t) => {
                  const from = t.Display_From ? Date.parse(t.Display_From) : -Infinity;
                  const to = t.Display_To ? Date.parse(t.Display_To) : Infinity;
                  return from <= now && now <= to;
                })
                .map((t) => ({ message: stripHtml(String(t.Message)), priority: t.Priority ?? null, affectedRoutes: routesOf(t.Affected_Service_Ids), until: t.Display_To ?? null }))
            : [];
        const cutoff = now - 30 * 86_400_000;
        const all =
          notices.status === "fulfilled"
            ? (notices.value.AnnouncementsResult?.Announcement ?? [])
                .filter((a) => a.Status === "Enabled" && a.Text)
                .map((a) => ({ message: clip(stripHtml(String(a.Text)), 500), priority: a.Priority ?? null, affectedRoutes: routesOf(a.Affected_Service_Ids), postedOn: a.Created_On ?? null }))
                .sort((a, b) => Date.parse(b.postedOn ?? "") - Date.parse(a.postedOn ?? ""))
            : [];
        const announcements = include_older ? all.slice(0, 10) : all.filter((a) => Date.parse(a.postedOn ?? "") >= cutoff);
        return ok({
          asOf: ctx.now().toISOString(),
          liveNotices: live,
          announcements,
          notes: [live.length + announcements.length === 0 ? "No active service notices." : "Check the NUS uNivUS app for the official word."],
        });
      } catch (err) {
        return fail(errorMessage(err));
      }
    },
  );
}
