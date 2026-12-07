import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { defaultConfig } from "./config";
import { rateLimit } from "./ratelimit";
import { createServer, type ServerOptions } from "./server";

const CORS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type, accept, mcp-protocol-version, mcp-session-id, last-event-id",
  "access-control-expose-headers": "mcp-session-id",
};

const MAX_BODY_BYTES = 64 * 1024;

function jsonRpcError(status: number, code: number, message: string, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ jsonrpc: "2.0", error: { code, message }, id: null }), {
    status,
    headers: { "content-type": "application/json", ...CORS, ...headers },
  });
}

export function clientIp(req: Request): string {
  const h = req.headers;
  return (
    h.get("x-nf-client-connection-ip") ??
    h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ??
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    h.get("x-real-ip") ??
    "unknown"
  );
}

/**
 * Stateless Streamable HTTP endpoint. Every POST gets its own server, so it runs on serverless as well as plain Node.
 * Pass a Web Standard Request, get a Response.
 */
export async function handleMcpRequest(req: Request, opts: ServerOptions & { rateLimitPerMinute?: number } = {}): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") {
    return jsonRpcError(405, -32000, "Method not allowed. This server speaks MCP Streamable HTTP: send a JSON-RPC POST.", { allow: "POST, OPTIONS" });
  }
  const limit = opts.rateLimitPerMinute ?? opts.config?.rateLimitPerMinute ?? defaultConfig.rateLimitPerMinute;
  const wait = rateLimit(clientIp(req), limit);
  if (wait > 0) return jsonRpcError(429, -32001, `Rate limit reached (${limit} requests a minute). Try again in ${wait} seconds.`, { "retry-after": String(wait) });
  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) return jsonRpcError(413, -32600, "Request body too large.");

  const server = createServer(opts);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  try {
    const res = await transport.handleRequest(req);
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
    return new Response(res.body, { status: res.status, headers });
  } finally {
    // The response body is already built in JSON mode, so the server can be released.
    queueMicrotask(() => void server.close());
  }
}
