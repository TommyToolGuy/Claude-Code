import "server-only";
import { headers } from "next/headers";

/**
 * The site's public address, for links in emails and Stripe return URLs.
 *
 * 1. SITE_URL (a runtime setting, e.g. a Cloudflare secret) or NEXT_PUBLIC_SITE_URL.
 * 2. Otherwise the address the visitor used (Host header).
 *
 * The 15-minute scheduled jobs have no visitor, so on Cloudflare they need
 * SITE_URL. Without it this throws rather than put a broken link (such as
 * "http://undefined/...") in an email.
 */
export async function siteOrigin() {
  const configured = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL;
  if (configured && !configured.includes("localhost") && /^https?:\/\/[a-z0-9.-]+(:\d{1,5})?\/?$/i.test(configured.trim())) return configured.trim().replace(/\/$/, "");
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").trim();
  if (isRealHost(host)) {
    const fwd = h.get("x-forwarded-proto");
    const proto = fwd === "http" || fwd === "https" ? fwd : host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https";
    return `${proto}://${host}`;
  }
  if (configured) return configured.trim().replace(/\/$/, ""); // a localhost setting, in development
  throw new Error("The site's address is unknown here. Set SITE_URL (for example https://smile702.example.workers.dev) so scheduled emails get working links.");
}

/** A usable host name, not a placeholder like "undefined" or the cron job's "*.invalid". */
export function isRealHost(host: string) {
  return /^[a-z0-9.-]+(:\d{1,5})?$/i.test(host) && !/^(undefined|null)(:|$)/i.test(host) && !/\.invalid(:\d+)?$/i.test(host);
}
