import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { VERSION, defaultConfig, type Config } from "./config";
import { registerBus } from "./tools/bus";
import { registerModules } from "./tools/modules";
import { registerNussu } from "./tools/nussu";
import type { Ctx } from "./tools/shared";
import { registerVenues } from "./tools/venues";

export const INSTRUCTIONS = [
  "Free, read-only tools for National University of Singapore (NUS) students. Unofficial: not affiliated with or endorsed by NUS or NUSSU.",
  "Bus times: use get_bus_arrivals with a stop code or name (find codes with list_bus_stops). Times are minutes to the next buses on the NUS Internal Shuttle Bus routes (A1, A2, D1, D2, K and others). Always say when the data is scheduled rather than live.",
  "Places: search_venues finds lecture rooms, canteens, printers and sports facilities. get_directions_link only builds a Google Maps or Apple Maps link.",
  "Modules: search_modules then get_module use NUSMods data for the current academic year.",
  "Events and clubs: list_nussu_events and list_nussu_clubs come from nussu.net, the NUSSU public website. Event dates are as announced, point the user to the link.",
  "Nothing here books, buys or changes anything. Do not guess times or room positions: if a tool says unavailable, say so.",
].join("\n");

export interface ServerOptions {
  config?: Partial<Config>;
  now?: () => Date;
}

export function createServer(opts: ServerOptions = {}): McpServer {
  const ctx: Ctx = { config: { ...defaultConfig, ...opts.config }, now: opts.now ?? (() => new Date()) };
  const server = new McpServer(
    { name: "nus-mcp", title: "NUS Campus: buses, venues, modules, events (unofficial)", version: VERSION, websiteUrl: ctx.config.siteUrl + "/developers" },
    { instructions: INSTRUCTIONS },
  );
  registerBus(server, ctx);
  registerVenues(server, ctx);
  registerModules(server, ctx);
  registerNussu(server, ctx);
  return server;
}
