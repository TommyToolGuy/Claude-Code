import "server-only";
import { headers } from "next/headers";
import { getDb } from "./db";
import { getRequestMeta } from "./request-meta";
import { sha256 } from "./auth/password";

export type AnalyticsType = "page_view" | "zip_search" | "match_preview";

/**
 * Records a first-party analytics event. No cookies, no IP address, no names.
 * Visitors are counted with a hash that changes every day, so the same person
 * can't be followed from one day to the next. Visitors who send the Global
 * Privacy Control signal are counted without even that daily hash.
 * Never throws: analytics must not break a page.
 */
export async function recordEvent(e: { type: AnalyticsType; path?: string; zip?: string | null; serviceSlug?: string | null }) {
  try {
    const h = await headers();
    if (h.get("purpose") === "prefetch" || h.get("next-router-prefetch")) return;
    const meta = await getRequestMeta();
    const optedOut = h.get("sec-gpc") === "1";
    const day = new Date().toISOString().slice(0, 10);
    const visitorHash = optedOut ? null : (await sha256(`${process.env.IP_HASH_SALT ?? "dev-only-salt"}|${day}|${meta.ipHash}|${meta.userAgent ?? ""}`)).slice(0, 24);
    const db = await getDb();
    await db.analyticsEvent.create({
      data: {
        type: e.type,
        path: e.path?.slice(0, 200) ?? null,
        zip: e.zip && /^\d{5}$/.test(e.zip) ? e.zip : null,
        serviceSlug: e.serviceSlug && /^[a-z0-9-]{1,80}$/.test(e.serviceSlug) ? e.serviceSlug : null,
        visitorHash,
      },
    });
  } catch (err) {
    console.error("analytics event failed", err);
  }
}
