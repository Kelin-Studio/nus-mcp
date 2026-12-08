import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import type { Deps } from "./types.js";
import { ToolError, type ToolDef } from "./tools/define.js";
import { tools } from "./tools/index.js";

export interface ToolResult {
  [key: string]: unknown;
  content: { type: "text"; text: string }[];
  isError?: boolean;
}

/** Run one tool and wrap the answer the way MCP wants it. Shared by the stdio server and the CLI. */
export async function runTool(tool: ToolDef, input: unknown, deps: Deps): Promise<ToolResult> {
  try {
    const parsed = z.object(tool.shape).parse(input ?? {});
    const out = await tool.run(parsed, deps);
    return { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] };
  } catch (e) {
    if (e instanceof ToolError) {
      return { isError: true, content: [{ type: "text", text: JSON.stringify({ error: e.message, ...e.extra }, null, 2) }] };
    }
    if (e instanceof z.ZodError) {
      const issues = e.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ");
      return { isError: true, content: [{ type: "text", text: JSON.stringify({ error: `Bad input. ${issues}` }, null, 2) }] };
    }
    const message = e instanceof Error ? e.message : String(e);
    return { isError: true, content: [{ type: "text", text: JSON.stringify({ error: `Unexpected failure: ${message}` }, null, 2) }] };
  }
}

export function buildServer(deps: Deps): McpServer {
  const server = new McpServer({ name: "nus-mcp-local", version: "0.2.0" });
  for (const tool of tools) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.shape,
        annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: tool.openWorld },
      },
      (input: unknown) => runTool(tool, input, deps),
    );
  }
  return server;
}

export async function serveStdio(deps: Deps): Promise<void> {
  await buildServer(deps).connect(new StdioServerTransport());
}
