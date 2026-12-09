import "server-only";

/**
 * Field-level encryption (AES-256-GCM) for secrets we must be able to read back,
 * such as two-step sign-in keys. The key comes from APP_ENCRYPTION_KEY
 * (32 random bytes, base64). Generate one with:  openssl rand -base64 32
 */
const DEV_KEY = "ZGV2LW9ubHkta2V5LWRvLW5vdC11c2UtaW4tcHJvZCE="; // "dev-only-key-do-not-use-in-prod!"

let cached: Promise<CryptoKey> | null = null;

function keyBytes() {
  const raw = process.env.APP_ENCRYPTION_KEY;
  if (!raw) {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEV_ENCRYPTION_KEY !== "1") {
      throw new Error("APP_ENCRYPTION_KEY is not set. Generate one with: openssl rand -base64 32");
    }
    return Uint8Array.from(atob(DEV_KEY), (c) => c.charCodeAt(0));
  }
  const bytes = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0));
  if (bytes.length !== 32) throw new Error("APP_ENCRYPTION_KEY must be 32 bytes, base64 encoded.");
  return bytes;
}

function getKey() {
  cached ??= crypto.subtle.importKey("raw", keyBytes() as BufferSource, "AES-GCM", false, ["encrypt", "decrypt"]);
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
