import { describe, expect, it, vi } from "vitest";
import { haversine, walkingMinutes } from "../src/tools/walking.js";
import { call, makeDeps } from "./fixtures.js";

describe("distance", () => {
  it("is zero for the same point", () => {
    expect(haversine({ lat: 1.3, lng: 103.77 }, { lat: 1.3, lng: 103.77 })).toBe(0);
  });

  it("measures a hundredth of a degree of latitude as about 1.11 km", () => {
    expect(haversine({ lat: 1.3, lng: 103.77 }, { lat: 1.31, lng: 103.77 })).toBeCloseTo(1111.95, 0);
  });

  it("turns metres into walking minutes with a detour factor", () => {
    expect(walkingMinutes(0)).toBe(0);
    expect(walkingMinutes(1000)).toBe(16);
  });
});

describe("walking_time tool", () => {
  it("resolves venue codes, ignoring case", async () => {
    const out = await call("walking_time", { from: "LT17", to: "com1-0210" });
    expect(out.straightLineMetres).toBeGreaterThan(135);
    expect(out.straightLineMetres).toBeLessThan(150);
    expect(out.walkingMinutes).toBe(3);
  });

  it("accepts coordinates without fetching venues", async () => {
    const fetchVenues = vi.fn(async () => {
      throw new Error("should not be called");
    });
    const out = await call("walking_time", { from: { lat: 1.3, lng: 103.77 }, to: { lat: 1.31, lng: 103.77 } }, makeDeps({ fetchVenues }));
    expect(fetchVenues).not.toHaveBeenCalled();
    expect(out.straightLineMetres).toBe(1112);
    expect(out.walkingMinutes).toBe(18);
  });

  it("suggests codes for an unknown venue", async () => {
    await expect(call("walking_time", { from: "LT99", to: "LT17" })).rejects.toThrow('Unknown venue "LT99"');
  });

  it("says when a known venue has no map position", async () => {
    await expect(call("walking_time", { from: "NOPOS", to: "LT17" })).rejects.toThrow("NUSMods has no map position for NOPOS.");
  });
});
