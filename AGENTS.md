# AGENTS.md

Instructions for AI coding agents working in this repository or using the NUS MCP server from a project of their own.

## What this repository is

The source and client configuration of `nus-mcp`, a free, read-only MCP server for students at the National University of Singapore. It is a free, non-commercial, unofficial project. The hosted copy runs at `https://www.nusmaps.com/mcp` (Streamable HTTP, no sign-in).

Layout:

- `server/`: the TypeScript server. `src/handler.ts` turns a Web Standard `Request` into a `Response`, so it runs in Next.js route handlers, Cloudflare Workers and Node. `src/tools/` has one file per tool group. `src/node.ts` is a tiny local runner.
- `plugin.json`, `mcp.json`, `skills/`: an Agent Plugins package (https://agent-plugins.org).
- `chatgpt-plugin/`: the package uploaded to the ChatGPT plugin directory.
- `local/`: the free tools. A self-contained npm package (`nus-mcp`) that runs on the user's machine as a stdio MCP server and a CLI. No account, no call to our servers. See "Free local tools" below.
- `.mcp.json`, `.vscode/mcp.json`, `.claude-plugin/`, `.cursor-plugin/`, `gemini-extension.json`, `skills.sh.json`: client manifests.
- `server.json`: Official MCP Registry entry (`com.nusmaps/mcp`). `glama.json`: Glama claim.
- `THIRD_PARTY_NOTICES.md`: where ideas for the free tools came from and the licence rules we followed.

## Rules for changes

- Every tool must set `title` and `annotations` with `readOnlyHint: true` and `destructiveHint: false`. No tool may write, book, buy, sign in or spend money.
- Upstreams are public: the NUS shuttle gateway, NUSMods (`api.nusmods.com`), the nussu.net public JSON feeds. Cache them (see `src/upstream.ts`), never hit them in a loop, send the `nus-mcp` user agent.
- Before editing a manifest, check `tools/list` against the server. Never list a tool that does not exist.
- Say "unofficial" wherever the project describes itself. Do not use NUS or NUSSU logos.
- Type check and run the tests in `server/` before every commit (`tsc --noEmit`, `vitest run`).
- Hosting copy: `nusmaps.com` vendors `server/src` into `src/lib/nus-mcp` with `node server/scripts/sync-to.mjs <target>`. Change the source here first, then sync.
- No secrets in this repo. The server needs none.

## Free local tools

`local/` holds seven tools: `timetable_clash_check`, `timetable_build`, `cap_calculator`, `prerequisite_tree`, `exam_ics_export`, `walking_time`, `academic_week`.

Install and run:

- MCP server on stdio: `npx -y nus-mcp`
- One tool from the shell: `npx -y nus-mcp run <tool> '<json>'`, list them with `npx -y nus-mcp list`

Test and rebuild (from `local/`): `npm install`, `npm run typecheck`, `npm test`, `npm run build`. The tests use fixtures and a fake `deps`, so they never touch the network.

Rules for changes:

- One tool per file in `local/src/tools/`, each a `defineTool({ name, title, description, openWorld, shape, run })`, registered in `tools/index.ts`. Copy the smallest file to start.
- `run(input, deps)` stays pure apart from `deps`. Only `local/src/nusmods.ts` may use the network. Report failures with `ToolError`, never a thrown stack trace.
- Every tool needs a test in `local/test/`. Dates and weeks come from `calendar.ts`; do not reimplement week maths inside a tool.
- Write code from public specs and data formats. Do not copy code from a repository without a licence, and do not copy GPL or AGPL code (see `THIRD_PARTY_NOTICES.md`). If a new idea comes from an MIT project, add it to that file.
- Skill scripts in `skills/*/scripts/` call `npx -y nus-mcp run ...`. Keep their examples in step with the tool schemas.

## Using the server

- Agent-readable summary: https://www.nusmaps.com/llms.txt and https://www.nusmaps.com/agents.md
- Facts to keep straight: bus times are minutes to the next buses and are scheduled departures outside service hours; NUSMods data is for the current academic year; NUSSU event dates are as announced in weekly emails.
