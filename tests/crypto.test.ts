import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

async function freshCrypto(key: string | undefined) {
  vi.resetModules();
  if (key === undefined) delete process.env.APP_ENCRYPTION_KEY;
  else process.env.APP_ENCRYPTION_KEY = key;
  return import("@/server/crypto");
}

afterEach(() => {
  delete process.env.APP_ENCRYPTION_KEY;
});

describe("APP_ENCRYPTION_KEY formats", () => {
  it("accepts 32 random bytes in base64", async () => {
    const c = await freshCrypto(btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))));
    expect(await c.decryptText(await c.encryptText("secret"))).toBe("secret");
  });

  it("accepts a long random string from a password manager", async () => {
    const key = "Tq8#vN2!pL9@wR4$xZ7%kM3^bH6&cJ1*dF5";
    const c = await freshCrypto(key);
    const stored = await c.encryptText("secret");
    expect(await c.decryptText(stored)).toBe("secret");
    const again = await freshCrypto(key);
    expect(await again.decryptText(stored)).toBe("secret");
    const other = await freshCrypto(key + "x");
    await expect(other.decryptText(stored)).rejects.toThrow();
  });

  it("rejects a short key", async () => {
    const c = await freshCrypto("too-short");
    await expect(c.encryptText("secret")).rejects.toThrow(/too short/);
  });
});
