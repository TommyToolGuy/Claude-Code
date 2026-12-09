import "server-only";
import { headers } from "next/headers";

/** Hash of the visitor's IP (never stored raw), used for rate limiting and consent records. */
export async function getRequestMeta() {
  const h = await headers();
  const ip = h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const salt = process.env.IP_HASH_SALT ?? "dev-only-salt";
  const data = new TextEncoder().encode(`${salt}:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  const ipHash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  return { ipHash, userAgent: h.get("user-agent")?.slice(0, 300) ?? null };
}
