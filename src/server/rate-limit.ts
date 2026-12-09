import "server-only";
import { getDb } from "@/server/db";

/**
 * Rate limiting shared by every server or Cloudflare Worker instance, stored in
 * the database (one row per key). A single atomic SQL statement counts the hit
 * and starts a new window when the old one has passed.
 *
 * If the database can't be reached the request is allowed (and logged), so a
 * database hiccup never locks everyone out. Cloudflare's own rate limiting
 * rules sit in front of this in production (docs/SECURITY.md).
 */
export async function rateLimit(key: string, limit: number, windowMs: number): Promise<{ ok: boolean; retryAfterSeconds?: number }> {
  try {
    const db = await getDb();
    const seconds = Math.max(1, Math.round(windowMs / 1000));
    const rows = await db.$queryRaw<{ count: number; window_start: Date }[]>`
      INSERT INTO rate_limits (key, window_start, count) VALUES (${key.slice(0, 200)}, now(), 1)
      ON CONFLICT (key) DO UPDATE SET
        count = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${seconds}) THEN 1 ELSE rate_limits.count + 1 END,
        window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => ${seconds}) THEN now() ELSE rate_limits.window_start END
      RETURNING count, window_start`;
    const row = rows[0];
    if (!row || row.count <= limit) return { ok: true };
    const retry = Math.ceil((new Date(row.window_start).getTime() + windowMs - Date.now()) / 1000);
    return { ok: false, retryAfterSeconds: Math.max(1, retry) };
  } catch (e) {
    console.error("rate limit check failed; allowing request", e);
    return { ok: true };
  }
}

/** Removes counters whose window ended long ago. Called by the scheduled job. */
export async function pruneRateLimits() {
  const db = await getDb();
  const { count } = await db.rateLimit.deleteMany({ where: { windowStart: { lt: new Date(Date.now() - 24 * 3_600_000) } } });
  return count;
}
