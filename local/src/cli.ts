#!/usr/bin/env node
import { liveDeps } from "./nusmods.js";
import { runTool, serveStdio } from "./stdio.js";
import { findTool, tools } from "./tools/index.js";

const USAGE = `nus-mcp: free NUS student tools that run on your own machine.

  nus-mcp                         start the MCP server on stdio (for Claude, Cursor, VS Code, Codex)
  nus-mcp list                    list the tools
  nus-mcp run <tool> '<json>'     run one tool and print the JSON answer

Example:
  nus-mcp run cap_calculator '{"modules":[{"grade":"A","credits":4},{"grade":"B+","credits":4}]}'
`;

async function main(argv: string[]): Promise<number> {
  const [command, name, json] = argv;

  if (command === undefined) {
    await serveStdio(liveDeps());
    return 0;
  }
  if (command === "help" || command === "--help" || command === "-h") {
    process.stdout.write(USAGE);
    return 0;
  }
  if (command === "list") {
    for (const t of tools) process.stdout.write(`${t.name}\t${t.title}\n`);
    return 0;
  }
  if (command === "run") {
    const tool = name ? findTool(name) : undefined;
    if (!tool) {
      process.stderr.write(`Unknown tool "${name ?? ""}". Run "nus-mcp list".\n`);
      return 2;
    }
    let input: unknown = {};
    if (json) {
      try {
        input = JSON.parse(json);
      } catch {
        process.stderr.write("The input must be valid JSON.\n");
        return 2;
      }
    }
    const result = await runTool(tool, input, liveDeps());
    process.stdout.write(`${result.content[0]?.text ?? ""}\n`);
    return result.isError ? 1 : 0;
  }
  process.stderr.write(USAGE);
  return 2;
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (e: unknown) => {
    process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
    process.exitCode = 1;
  },
);
