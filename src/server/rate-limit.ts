import "server-only";

/**
 * Simple in-memory rate limiter (per server instance).
 * Good enough for development and a single server. Before launch on Cloudflare,
 * pair it with Cloudflare's built-in Rate Limiting rules (see docs/DEPLOY-CLOUDFLARE.md),
 * because each Worker instance has its own memory.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 10_000) for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    return { ok: true };
  }
  b.count += 1;
  return { ok: b.count <= limit, retryAfterSeconds: Math.ceil((b.resetAt - now) / 1000) };
}
