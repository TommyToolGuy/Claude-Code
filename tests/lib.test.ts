import { describe, expect, it } from "vitest";
import { boundingBox, distanceMiles } from "@/lib/geo";
import { summarizeHours, formatRanges } from "@/lib/hours";
import { parseSearchFilters } from "@/lib/search-params";
import { checkZip } from "@/lib/zip";

describe("distanceMiles", () => {
  it("is zero for the same point", () => {
    expect(distanceMiles(36.1, -115.1, 36.1, -115.1)).toBe(0);
  });
  it("estimates Las Vegas Strip to downtown Henderson (~13–17 mi)", () => {
    const d = distanceMiles(36.1147, -115.1728, 36.0397, -114.9819);
    expect(d).toBeGreaterThan(10);
    expect(d).toBeLessThan(18);
  });
  it("bounding box contains points within the radius", () => {
    const box = boundingBox(36.1, -115.1, 10);
    expect(box.minLat).toBeLessThan(36.1);
    expect(box.maxLng).toBeGreaterThan(-115.1);
    expect(box.maxLat - box.minLat).toBeCloseTo(20 / 69, 3);
  });
});

describe("hours", () => {
  it("formats ranges in 12-hour time", () => {
    expect(formatRanges([["08:00", "17:30"]])).toBe("8 AM – 5:30 PM");
    expect(formatRanges([])).toBe("Closed");
  });
  it("groups consecutive days with the same hours", () => {
    const h = { mon: [["08:00", "17:00"]], tue: [["08:00", "17:00"]], wed: [["08:00", "17:00"]], fri: [["08:00", "12:00"]] } as never;
    expect(summarizeHours(h)).toBe("Mon–Wed 8 AM – 5 PM · Fri 8 AM – 12 PM");
  });
  it("returns null when hours were never provided", () => {
    expect(summarizeHours(null)).toBeNull();
  });
});

describe("search filters", () => {
  it("accepts a valid search", () => {
    const r = parseSearchFilters({ zip: "89052", radius: "15", service: "implants", emergency: "1" });
    expect(r.success && r.data).toMatchObject({ zip: "89052", radius: 15, service: "implants", emergency: true });
  });
  it("rejects a bad ZIP with a friendly message", () => {
    const r = parseSearchFilters({ zip: "12ab" });
    expect(r.success).toBe(false);
  });
  it("falls back to safe defaults for tampered values", () => {
    const r = parseSearchFilters({ zip: "89052", radius: "9999", service: "'; DROP TABLE dentists;--" });
    expect(r.success && r.data).toMatchObject({ radius: 10, service: undefined });
  });
});

describe("checkZip", () => {
  it("flags launch-area ZIPs", () => {
    expect(checkZip("89052")).toEqual({ ok: true, zip: "89052", inServiceArea: true });
    expect(checkZip("10001")).toEqual({ ok: true, zip: "10001", inServiceArea: false });
    expect(checkZip("123").ok).toBe(false);
  });
});
