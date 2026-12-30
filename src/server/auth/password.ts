/**
 * Password hashing with PBKDF2-SHA256 (Web Crypto), which works the same on a
 * Node server and on Cloudflare Workers. Stored format:
 *   pbkdf2-sha256$<iterations>$<salt base64url>$<hash base64url>
 * Only the hash is stored; passwords can't be recovered from it.
 */
// Cloudflare Workers' Web Crypto refuses PBKDF2 above 100,000 iterations (the local
// workerd used by `wrangler dev` doesn't enforce this, so only the live site failed).
// 100k is the most the platform allows; hashes are salted per user and sign-in is
// rate-limited and locked after repeated failures.
const ITERATIONS = 100_000;
/** The highest iteration count Cloudflare Workers can verify. */
export const MAX_ITERATIONS = 100_000;
const KEY_BYTES = 32;

const enc = new TextEncoder();

export function toB64url(bytes: Uint8Array) {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string) {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function derive(password: string, salt: Uint8Array, iterations: number) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
    key,
    KEY_BYTES * 8,
  );
  return new Uint8Array(bits);
}

export async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(password, salt, ITERATIONS);
  return `pbkdf2-sha256$${ITERATIONS}$${toB64url(salt)}$${toB64url(hash)}`;
}

/** Constant-time comparison so response timing doesn't leak how much of a hash matched. */
function timingSafeEqual(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function verifyPassword(password: string, stored: string) {
  const [scheme, iter, salt, hash] = stored.split("$");
  const iterations = Number(iter);
  if (scheme !== "pbkdf2-sha256" || !salt || !hash || !Number.isInteger(iterations) || iterations < 100_000 || iterations > MAX_ITERATIONS) {
    return false;
  }
  const actual = await derive(password, fromB64url(salt), iterations);
  return timingSafeEqual(actual, fromB64url(hash));
}

/** Compared against when an email has no account, so a wrong email takes as long as a wrong password. */
export const DUMMY_HASH = `pbkdf2-sha256$${ITERATIONS}$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`;

/** Password rules: long enough to be strong, short enough to avoid abuse. */
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

export async function sha256(value: string) {
  return toB64url(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(value))));
}

export function randomToken(bytes = 32) {
  return toB64url(crypto.getRandomValues(new Uint8Array(bytes)));
}
