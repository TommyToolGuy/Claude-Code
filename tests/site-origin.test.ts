import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const headerValues = new Map<string, string>();
vi.mock("next/headers", () => ({ headers: async () => ({ get: (k: string) => headerValues.get(k) ?? null }) }));

const { isRealHost, siteOrigin } = await import("@/server/site");

afterEach(() => {
  headerValues.clear();
  vi.unstubAllEnvs();
});

describe("site address for email links", () => {
  it("rejects placeholder hosts", () => {
    expect(isRealHost("undefined")).toBe(false);
    expect(isRealHost("smile702.invalid")).toBe(false);
    expect(isRealHost("")).toBe(false);
    expect(isRealHost("smile702.example.workers.dev")).toBe(true);
    expect(isRealHost("localhost:3100")).toBe(true);
  });

  it("uses SITE_URL first", async () => {
    vi.stubEnv("SITE_URL", "https://smile702.example.workers.dev/");
    headerValues.set("host", "other.example");
    expect(await siteOrigin()).toBe("https://smile702.example.workers.dev");
  });

  it("uses the visitor's host when nothing is set", async () => {
    vi.stubEnv("SITE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    headerValues.set("host", "smile702.example.workers.dev");
    expect(await siteOrigin()).toBe("https://smile702.example.workers.dev");
  });

  it("never builds an http://undefined link (scheduled job without SITE_URL)", async () => {
    vi.stubEnv("SITE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    headerValues.set("host", "undefined");
    headerValues.set("x-forwarded-proto", "http");
    await expect(siteOrigin()).rejects.toThrow(/SITE_URL/);
  });
});
