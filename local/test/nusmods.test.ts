import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchModule, moduleUrl } from "../src/nusmods.js";

describe("moduleUrl", () => {
  it("writes the academic year with a hyphen", () => {
    expect(moduleUrl("2025/2026", "CS2030")).toBe("https://api.nusmods.com/v2/2025-2026/modules/CS2030.json");
    expect(moduleUrl("2025-2026", "CS2030")).toBe("https://api.nusmods.com/v2/2025-2026/modules/CS2030.json");
  });
});

describe("fetchModule", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("falls back to the previous year when the current one is not published yet", async () => {
    const urls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        urls.push(url);
        return url.includes("2026-2027")
          ? new Response("", { status: 404 })
          : new Response(JSON.stringify({ moduleCode: "CS2030", acadYear: "2025/2026" }), { status: 200 });
      }),
    );
    const mod = await fetchModule("cs2030", undefined, new Date("2026-12-08T00:00:00Z"));
    expect(mod.moduleCode).toBe("CS2030");
    expect(urls).toEqual([
      "https://api.nusmods.com/v2/2026-2027/modules/CS2030.json",
      "https://api.nusmods.com/v2/2025-2026/modules/CS2030.json",
    ]);
  });

  it("reports an unknown code in both years", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 404 })));
    await expect(fetchModule("ZZ9999", undefined, new Date("2026-12-08T00:00:00Z"))).rejects.toThrow(/No NUSMods data for module ZZ9999/);
  });
});
