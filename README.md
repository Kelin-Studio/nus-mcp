# NUS MCP server

<img src="assets/logo.png" width="72" alt="NUS Maps logo" align="right">

NUS shuttle bus arrivals, campus venues, NUSMods modules and NUSSU events, inside your AI app. Ask Claude, ChatGPT, Gemini, Cursor or any MCP client "when is the next D1 at UTown?" or "what are the prerequisites for CS2030?" and get an answer from live public data.

Free, read-only, no sign-in. A personal open-source project by an NUS student. **Unofficial: not affiliated with or endorsed by NUS or NUSSU.**

Cline and other agents: see [llms-install.md](llms-install.md).

## Connect

No sign-in needed:

```
https://www.nusmaps.com/mcp
```

| App | How |
| --- | --- |
| Claude | Settings → Connectors → **Add custom connector**, paste the address |
| ChatGPT | Settings → Apps → Advanced → **Developer mode**, create an app with the address, **No authentication** |
| Claude Code | `claude mcp add --transport http nus-campus https://www.nusmaps.com/mcp` |
| Cursor | [Add to Cursor](https://cursor.com/install-mcp?name=nus-campus&config=eyJ1cmwiOiJodHRwczovL3d3dy5udXNtYXBzLmNvbS9tY3AifQ==), or the server from `.mcp.json` in this repo |
| Gemini CLI | `gemini extensions install https://github.com/EdwardZehuaZhang/nus-mcp` |
| Any Agent Plugins client | This repo is an [Agent Plugins](https://agent-plugins.org) package: `plugin.json` + `mcp.json` + `skills/` |
| VS Code | [Install in VS Code](https://insiders.vscode.dev/redirect/mcp/install?name=nus-campus&config=%7B%22type%22:%22http%22%2C%22url%22:%22https://www.nusmaps.com/mcp%22%7D), or `.vscode/mcp.json` in this repo |
| Copilot Studio, Perplexity | Add a custom MCP connector with the address above |

Then ask:

- "When is the next D1 at UTown?"
- "What are the prerequisites for CS2030, and when is the exam?"
- "Where can I print near E1?"
- "What NUSSU events are on this month?"
- "Give me a walking link from COM3 to Frontier canteen."

## Tools

All tools are read-only. None signs in, books, buys or changes anything.

| Tool | What it does |
| --- | --- |
| `get_bus_arrivals` | Minutes to the next buses of every NUS shuttle service at a stop, with plate and crowding when known |
| `list_bus_stops` | Stop codes and coordinates, optionally filtered by name |
| `get_active_buses` | Buses running now on a route (A1, A2, D1, D2, K, P, R1, R2 ...), with position and speed |
| `get_service_announcements` | Live disruption banners and recent shuttle bus announcements |
| `search_venues` | Lecture rooms by code or name (from NUSMods), canteens, printers and sports facilities with hours |
| `get_directions_link` | A Google Maps and Apple Maps directions link between two places (it builds a link, it does not plan the route) |
| `search_modules` | Find modules by code or title for the current academic year |
| `get_module` | One module: credits, prerequisites, preclusions, workload, exam dates, optional class timetable |
| `list_nussu_events` | Events and notices from NUSSU's public weekly emails on nussu.net |
| `list_nussu_clubs` | The NUSSU constituent clubs, how to join, and their events |

Every tool has a title and `readOnlyHint: true`. The endpoint allows 60 requests a minute per IP and caches upstream data (bus times for 5 seconds, modules for 6 hours, stops and venues for a day).

## Where the data comes from

- **Bus times:** the NUS shuttle bus data through the gateway of the [NUS Maps](https://www.nusmaps.com) app ([source](https://github.com/EdwardZehuaZhang/nus-nextbus-redesign-be)). Outside service hours the feed lists the next scheduled departures, and the tool says so. Announcements follow what NUS publishes.
- **Modules and lecture rooms:** [NUSMods](https://nusmods.com) public API and venue data. Please be considerate with it, as NUSMods asks. This server caches heavily so repeated questions do not reach NUSMods.
- **Events and clubs:** public JSON feeds on [nussu.net](https://nussu.net), built from NUSSU's own public weekly emails and club pages.
- **Canteens, printers, sports:** the NUS Maps app's own campus data.

This project is not affiliated with, endorsed by or sponsored by the National University of Singapore, NUSMods or NUSSU. Names are used only to say where data comes from.

## Run it yourself

```
cd server
npm install
npm run serve
```

then connect a client to `http://localhost:8787/mcp`. The handler in `server/src/handler.ts` takes a Web Standard `Request` and returns a `Response`, so it also fits a Next.js route handler or a Cloudflare Worker (see [`nusmaps.com`'s `/mcp` route](https://www.nusmaps.com/mcp) for the Next.js shape: `export const POST = (req) => handleMcpRequest(req)`). Point `config.gatewayUrl` at your own copy of the NextBus gateway if you run one.

## Links

- Docs: https://www.nusmaps.com/developers
- For coding agents: [AGENTS.md](AGENTS.md), https://www.nusmaps.com/llms.txt, https://www.nusmaps.com/agents.md
- Server card: https://www.nusmaps.com/.well-known/mcp/server-card.json
- ChatGPT plugin package (the ZIP uploaded to the plugin directory): [`chatgpt-plugin/`](chatgpt-plugin/)
- Official MCP Registry: `com.nusmaps/mcp`
- The app: [NUS Maps on the App Store](https://apps.apple.com/app/id6757093050)
- Support: https://www.nusmaps.com/support
- Privacy: https://www.nusmaps.com/app/privacy-policy

This repo holds the server source, the client configuration, two skills (`npx skills add EdwardZehuaZhang/nus-mcp`: `nus-campus` and `nus-modules`) and the plugin manifests for Cursor, Claude Code, Gemini CLI and LobeHub. MIT licence.
