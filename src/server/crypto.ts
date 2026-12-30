import "server-only";

/**
 * Field-level encryption (AES-256-GCM) for secrets we must be able to read back,
 * such as two-step sign-in keys. The key comes from APP_ENCRYPTION_KEY: either
 * 32 random bytes, base64 (openssl rand -base64 32), or any random string of
 * 32+ characters, e.g. from a password manager (hashed to a 256-bit key).
 */
const DEV_KEY = "ZGV2LW9ubHkta2V5LWRvLW5vdC11c2UtaW4tcHJvZCE="; // "dev-only-key-do-not-use-in-prod!"

let cached: Promise<CryptoKey> | null = null;

async function keyBytes(): Promise<Uint8Array> {
  const raw = process.env.APP_ENCRYPTION_KEY;
  if (!raw) {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEV_ENCRYPTION_KEY !== "1") {
      throw new Error("APP_ENCRYPTION_KEY is not set. Generate one with: openssl rand -base64 32");
    }
    return Uint8Array.from(atob(DEV_KEY), (c) => c.charCodeAt(0));
  }
  const value = raw.trim();
  let bytes: Uint8Array | null = null;
  try {
    bytes = Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
  } catch {
    bytes = null; // not base64: treat it as a passphrase below
  }
  if (bytes?.length === 32) return bytes;
  if (value.length >= 32) return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  throw new Error("APP_ENCRYPTION_KEY is too short. Use 32 random bytes in base64, or a random string of at least 32 characters.");
}

function getKey() {
  cached ??= keyBytes().then((k) => crypto.subtle.importKey("raw", k as BufferSource, "AES-GCM", false, ["encrypt", "decrypt"]));
  return cached;
}

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** Returns "v1.<iv>.<ciphertext>" (base64). */
export async function encryptText(plain: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await getKey(), new TextEncoder().encode(plain)));
  return `v1.${b64(iv)}.${b64(ct)}`;
}

export async function decryptText(stored: string) {
  const [v, iv, ct] = stored.split(".");
  if (v !== "v1" || !iv || !ct) throw new Error("Unknown encrypted format");
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) as BufferSource }, await getKey(), unb64(ct) as BufferSource);
  return new TextDecoder().decode(plain);
}
