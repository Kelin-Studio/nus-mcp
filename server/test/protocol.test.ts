import { beforeEach, describe, expect, it } from "vitest";
import { handleMcpRequest } from "../src/handler";
import { resetRateLimit } from "../src/ratelimit";

const post = (body: unknown, ip = "1.1.1.1") =>
  new Request("https://example.test/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });

beforeEach(() => resetRateLimit());

describe("mcp over http", () => {
  it("initialises and lists every tool with a title and read-only hint", async () => {
    const init = await handleMcpRequest(post({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } }));
    expect(init.status).toBe(200);
    const initBody = (await init.json()) as { result: { serverInfo: { name: string }; instructions: string } };
    expect(initBody.result.serverInfo.name).toBe("nus-mcp");
    expect(initBody.result.instructions).toContain("Unofficial");

    const list = await handleMcpRequest(post({ jsonrpc: "2.0", id: 2, method: "tools/list" }));
    const body = (await list.json()) as { result: { tools: { name: string; title?: string; annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean } }[] } };
    const names = body.result.tools.map((t) => t.name).sort();
    expect(names).toEqual(
      [
        "get_active_buses",
        "get_bus_arrivals",
        "get_directions_link",
        "get_module",
        "get_service_announcements",
        "list_bus_stops",
        "list_nussu_clubs",
        "list_nussu_events",
        "search_modules",
        "search_venues",
      ].sort(),
    );
    for (const t of body.result.tools) {
      expect(t.title, t.name).toBeTruthy();
      expect(t.annotations?.readOnlyHint, t.name).toBe(true);
      expect(t.annotations?.destructiveHint, t.name).toBe(false);
    }
  });

  it("builds a directions link without any network", async () => {
    const res = await handleMcpRequest(post({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "get_directions_link", arguments: { from: "1.2966,103.7764", to: "1.3000,103.7740" } } }));
    const body = (await res.json()) as { result: { isError?: boolean; structuredContent: { googleMapsUrl: string } } };
    expect(body.result.isError).toBeFalsy();
    expect(body.result.structuredContent.googleMapsUrl).toContain("travelmode=walking");
  });

  it("rejects GET and rate limits a flood", async () => {
    const get = await handleMcpRequest(new Request("https://example.test/mcp"));
    expect(get.status).toBe(405);
    let last = 200;
    for (let i = 0; i < 5; i++) last = (await handleMcpRequest(post({ jsonrpc: "2.0", id: i, method: "ping" }, "9.9.9.9"), { rateLimitPerMinute: 3 })).status;
    expect(last).toBe(429);
  });
});
