# AGENTS.md

Instructions for AI coding agents working in this repository or using the NUS MCP server from a project of their own.

## What this repository is

The source and client configuration of `nus-mcp`, a free, read-only MCP server for students at the National University of Singapore. It is a personal, non-commercial, unofficial project. The hosted copy runs at `https://www.nusmaps.com/mcp` (Streamable HTTP, no sign-in).

Layout:

- `server/`: the TypeScript server. `src/handler.ts` turns a Web Standard `Request` into a `Response`, so it runs in Next.js route handlers, Cloudflare Workers and Node. `src/tools/` has one file per tool group. `src/node.ts` is a tiny local runner.
- `plugin.json`, `mcp.json`, `skills/`: an Agent Plugins package (https://agent-plugins.org).
- `chatgpt-plugin/`: the package uploaded to the ChatGPT plugin directory.
- `.mcp.json`, `.vscode/mcp.json`, `.claude-plugin/`, `.cursor-plugin/`, `gemini-extension.json`, `lhm.plugin.json`, `skills.sh.json`: client manifests.
- `server.json`: Official MCP Registry entry (`com.nusmaps/mcp`). `glama.json`: Glama claim.

## Rules for changes

- Every tool must set `title` and `annotations` with `readOnlyHint: true` and `destructiveHint: false`. No tool may write, book, buy, sign in or spend money.
- Upstreams are public: the NUS shuttle gateway, NUSMods (`api.nusmods.com`), the nussu.net public JSON feeds. Cache them (see `src/upstream.ts`), never hit them in a loop, send the `nus-mcp` user agent.
- Before editing a manifest, check `tools/list` against the server. Never list a tool that does not exist.
- Say "unofficial" wherever the project describes itself. Do not use NUS or NUSSU logos.
- Type check and run the tests in `server/` before every commit (`tsc --noEmit`, `vitest run`).
- Hosting copy: `nusmaps.com` vendors `server/src` into `src/lib/nus-mcp` with `node server/scripts/sync-to.mjs <target>`. Change the source here first, then sync.
- No secrets in this repo. The server needs none.

## Using the server

- Agent-readable summary: https://www.nusmaps.com/llms.txt and https://www.nusmaps.com/agents.md
- Facts to keep straight: bus times are minutes to the next buses and are scheduled departures outside service hours; NUSMods data is for the current academic year; NUSSU event dates are as announced in weekly emails.
