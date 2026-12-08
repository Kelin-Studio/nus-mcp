# nus-mcp (local tools)

Free NUS student tools that run on your own machine. No account, no API key, and nothing is sent to Kelin Studio servers. The only network calls are to the public NUSMods API, and only for the tools that need module data.

Unofficial. Not affiliated with NUS or NUSMods.

## Run it

As an MCP server on stdio (Claude, Cursor, VS Code, Codex, Gemini CLI):

```bash
npx -y nus-mcp
```

As a command line tool:

```bash
npx -y nus-mcp list
npx -y nus-mcp run cap_calculator '{"modules":[{"grade":"A","credits":4},{"grade":"B+","credits":4}]}'
```

## Tools

| Tool | What it does | Network |
| --- | --- | --- |
| `timetable_clash_check` | Takes chosen lesson slots and reports every real clash, with the first clashing date | NUSMods |
| `timetable_build` | Picks lesson slots for your modules with no clashes, preferring free days and short gaps | NUSMods |
| `cap_calculator` | Current CAP, or the CAP you still need to reach a target | none |
| `prerequisite_tree` | Prerequisites, and what a module unlocks, as a tree | NUSMods |
| `exam_ics_export` | Exam dates for your modules as an `.ics` calendar file | NUSMods |
| `walking_time` | Walking distance and minutes between two NUS venues or coordinates | NUSMods venue list |
| `academic_week` | The NUS academic week for any date (Recess Week, Reading Week, exams) | none |

Every tool returns JSON. Errors come back as a plain message with `isError` set, never a stack trace.

## Layout

```
src/
  cli.ts            entry point: stdio server, list, run
  stdio.ts          MCP server and the shared runTool wrapper
  nusmods.ts        the only file that touches the network
  calendar.ts       academic calendar and week maths
  timetable.ts      lesson, week and clash maths
  tools/            one file per tool, listed in tools/index.ts
test/               vitest, fixtures in test/fixtures.ts
```

Each tool file exports one `defineTool({ name, title, description, openWorld, shape, run })`. `run(input, deps)` is pure apart from `deps`, so tests pass a fake `deps` and never touch the network.

## Develop

```bash
npm install
npm run typecheck
npm test
npm run build
```

To add a tool: copy the smallest file in `src/tools/`, change the schema and `run`, add it to `src/tools/index.ts`, add a test.

MIT. See `../THIRD_PARTY_NOTICES.md`.
