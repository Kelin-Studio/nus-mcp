# NUS Maps for AI

<img src="assets/logo.png" width="72" alt="NUS Maps logo" align="right">

NUS Maps for AI puts the campus inside your AI app. Ask when the next D1 reaches UTown, what the prerequisites for CS2030 are, where to print near E1 or which NUSSU events are on this week, and get the answer from live public data. It is free, read-only and needs no sign-in.

Unofficial. Not affiliated with or endorsed by NUS, NUSMods or NUSSU. Made by [Kelin Studio](https://www.kelin.studio), MIT licensed.

<a href="https://www.nusmaps.com/developers"><img src="https://img.shields.io/badge/ChatGPT-Add_the_connector-10a37f?style=for-the-badge&logo=openai&logoColor=white" alt="Add NUS Maps to ChatGPT" height="36"></a>
<a href="https://www.nusmaps.com/developers"><img src="https://img.shields.io/badge/Claude-Add_the_connector-d97757?style=for-the-badge&logo=anthropic&logoColor=white" alt="Add NUS Maps to Claude" height="36"></a>
<a href="https://cursor.com/install-mcp?name=nus-campus&config=eyJ1cmwiOiJodHRwczovL3d3dy5udXNtYXBzLmNvbS9tY3AifQ=="><img src="https://img.shields.io/badge/Cursor-Install_server-000000?style=for-the-badge&logo=cursor&logoColor=white" alt="Install in Cursor" height="36"></a>
<a href="https://insiders.vscode.dev/redirect/mcp/install?name=nus-campus&config=%7B%22type%22:%22http%22%2C%22url%22:%22https://www.nusmaps.com/mcp%22%7D"><img src="https://img.shields.io/badge/VS_Code-Install_server-0098ff?style=for-the-badge&logo=visualstudiocode&logoColor=white" alt="Install in VS Code" height="36"></a>

[![nus-campus MCP server](https://glama.ai/mcp/servers/Kelin-Studio/nus-mcp/badges/score.svg)](https://glama.ai/mcp/servers/Kelin-Studio/nus-mcp)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/Kelin-Studio/nus-mcp?display_name=tag)](https://github.com/Kelin-Studio/nus-mcp/releases)
[![Official MCP Registry](https://img.shields.io/badge/MCP_Registry-com.nusmaps%2Fmcp-5b5bd6)](https://registry.modelcontextprotocol.io/v0/servers?search=com.nusmaps)

![NUS Maps for AI answering a shuttle bus, a module and a printer question](assets/demo.gif)

## Install

Choose your app below. The server runs at `https://www.nusmaps.com/mcp`, so you do not need to run anything yourself and there is no API key.

| Client | Install |
| --- | --- |
| ChatGPT | Settings, Apps, Advanced, turn on **Developer mode**, then create an app with the server URL above and **No authentication**. [Steps with pictures](https://www.nusmaps.com/developers). |
| Claude | Settings, Connectors, **Add custom connector**, paste `https://www.nusmaps.com/mcp`. |
| Claude Code | Install from this repository's marketplace with the [commands below](#claude-code). |
| Codex | Add the server to `~/.codex/config.toml` with the [Codex steps](llms-install.md#codex). |
| Gemini CLI | Install this repository as an extension with the [command below](#gemini-cli). |
| Cursor | Press the Cursor button above, or use `.mcp.json` from this repository. |
| VS Code | Press the VS Code button above, or use `.vscode/mcp.json` from this repository. |
| Cline and other MCP clients | Follow the [direct connection guide](llms-install.md#direct-mcp-connection). |

### Claude Code

Run these in a Claude Code session:

```text
/plugin marketplace add Kelin-Studio/nus-mcp#release
/plugin install nus-campus@nus-campus
```

### Gemini CLI

Run this in your terminal, then restart the Gemini CLI session:

```sh
gemini extensions install https://github.com/Kelin-Studio/nus-mcp --ref release
```

Both commands use the stable `release` branch. Installing the package also adds the two skills that come with it (`nus-campus` and `nus-modules`). You can add only the skills with `npx skills add Kelin-Studio/nus-mcp`.

## Try it

- "When is the next D1 at UTown?"
- "What are the prerequisites for CS2030, and when is the exam?"
- "Where can I print near E1?"
- "What NUSSU events are on this month?"
- "Give me a walking link from COM3 to Frontier canteen."

Bus times are minutes to the next buses. Outside service hours the shuttle feed lists scheduled departures, and the answer says so.

## Free tools (run locally, no account)

Seven tools run on your own machine through `npx`. They need Node 20 or newer and no account, and nothing goes to our servers. Only NUSMods is contacted, for module data.

```sh
npx -y nus-mcp list
npx -y nus-mcp run cap_calculator '{"modules":[{"grade":"A","credits":4},{"grade":"B+","credits":4}]}'
```

To use them in an AI app, add a stdio server with command `npx` and args `-y nus-mcp` (setup for Cline and Codex is in [llms-install.md](llms-install.md#local-tools-stdio-no-account)). For Claude Code, run `claude mcp add nus-local -- npx -y nus-mcp`.

| Tool | Network | What it does |
| --- | --- | --- |
| `timetable_clash_check` | NUSMods | Checks chosen lessons for clashes, with the first shared date and the number of clashing weeks |
| `timetable_build` | NUSMods | Builds up to five clash free timetables for a module list, with free days and start or end limits |
| `cap_calculator` | None | CAP from grades and credits, plus the CAP you need to reach a target |
| `prerequisite_tree` | NUSMods | The prerequisite tree of a module, marking what you have completed |
| `exam_ics_export` | NUSMods | An `.ics` calendar file with your module exam dates |
| `walking_time` | NUSMods | Distance and walking minutes between two venues or coordinates |
| `academic_week` | None | The NUS academic week for a date, including Recess and Reading Week |

Each tool is one small typed file in [`local/src/tools/`](local/src/tools) with tests in [`local/test/`](local/test). The two skills in `skills/` also call them through `scripts/run.sh`. [AGENTS.md](AGENTS.md) explains how to run, test and rebuild them, and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) lists the open source projects that informed the designs.

## Tools of the hosted server

All ten tools are read-only and need no sign-in. None books, buys, signs in or changes anything.

| Tool | Sign-in | What it does |
| --- | --- | --- |
| `get_bus_arrivals` | No | Minutes to the next buses of every NUS shuttle service at a stop, with plate and crowding when known |
| `list_bus_stops` | No | Stop codes and coordinates, optionally filtered by name |
| `get_active_buses` | No | Buses running now on a route (A1, A2, D1, D2, K, P, R1, R2 and more), with position and speed |
| `get_service_announcements` | No | Live disruption banners and recent shuttle bus announcements |
| `search_venues` | No | Lecture rooms by code or name (from NUSMods), canteens, printers and sports facilities with hours |
| `get_directions_link` | No | A Google Maps and Apple Maps directions link between two places (it builds a link and does not plan the route) |
| `search_modules` | No | Find modules by code or title for the current academic year |
| `get_module` | No | One module: credits, prerequisites, preclusions, workload, exam dates, optional class timetable |
| `list_nussu_events` | No | Events and notices from NUSSU's public weekly emails on nussu.net |
| `list_nussu_clubs` | No | The NUSSU constituent clubs, how to join, and their events |

Every tool has a title and `readOnlyHint: true`. The endpoint allows 60 requests a minute per IP and caches upstream data (bus times for 5 seconds, modules for 6 hours, stops and venues for a day).

## Try it on Glama

The [Glama listing](https://glama.ai/mcp/servers/Kelin-Studio/nus-mcp) shows the tools and the quality score. The hosted endpoint also has a [Glama connector page](https://glama.ai/mcp/connectors/com.nusmaps/mcp), where you can test it online.

## Where the data comes from

- **Bus times:** the NUS shuttle bus data through the gateway of the [NUS Maps](https://www.nusmaps.com) app.
- **Modules and lecture rooms:** the public [NUSMods](https://nusmods.com) API and venue data. The server caches heavily so repeated questions do not reach NUSMods.
- **Events and clubs:** public JSON feeds on [nussu.net](https://nussu.net), built from NUSSU's own public weekly emails and club pages.
- **Canteens, printers, sports:** the NUS Maps app's own campus data.

Names are used only to say where data comes from.

## Pricing

Nothing. There is no plan, no credit and no account.

## Privacy and access

The server stores nothing about you. Your question goes to your AI app as usual, and the tool call sends only the stop, module code or search text to the hosted endpoint. The endpoint keeps no user data and uses no cookies. See the [privacy policy](https://www.nusmaps.com/app/privacy-policy).

## Run the hosted server yourself

```sh
cd server
npm install
npm run serve
```

Then connect a client to `http://localhost:8787/mcp`. The handler in `server/src/handler.ts` takes a Web Standard `Request` and returns a `Response`, so it also runs in a Next.js route handler or a Cloudflare Worker.

## Versions and development

`main` holds development source. The `release` branch and [GitHub Releases](https://github.com/Kelin-Studio/nus-mcp/releases) hold tagged packages. Directory listings follow their own update process, so check the version a directory offers separately.

The repository has two packages: `local/` (the free tools, published to npm as `nus-mcp`) and `server/` (the hosted endpoint). To check changes, run this in each of them:

```sh
npx tsc --noEmit
npx vitest run
```

See [AGENTS.md](AGENTS.md) for the rules agents follow when they change this repository.

## Support

- [Developer guide](https://www.nusmaps.com/developers)
- [Install guide for AI agents](llms-install.md)
- [Third party notices](THIRD_PARTY_NOTICES.md)
- [llms.txt](https://www.nusmaps.com/llms.txt) and [agents.md](https://www.nusmaps.com/agents.md)
- [Server card](https://www.nusmaps.com/.well-known/mcp/server-card.json)
- [Support](https://www.nusmaps.com/support)
- [The NUS Maps app on the App Store](https://apps.apple.com/app/id6757093050)

Maintained by Kelin Studio. The files in this repository are licensed under [MIT](LICENSE).
