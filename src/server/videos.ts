import "server-only";
import { getDb } from "./db";

/**
 * Practice intro videos: who can upload, and the phone alert for new uploads.
 */

/**
 * Uploading a video is included with a paid membership, so the practice must have
 * an ACTIVE membership (paid through Stripe, or arranged by an admin) before it can
 * upload anything. Trials and past-due memberships don't count. Checked on the server
 * for every upload, not just by hiding the button.
 */
export async function videoUploadAccess(dentistId: string): Promise<{ ok: true } | { ok: false; reason: "no_membership" }> {
  const db = await getDb();
  const now = new Date();
  const sub = await db.subscription.findFirst({
    where: { dentistId, status: "ACTIVE", OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gte: now } }] },
    select: { id: true },
  });
  return sub ? { ok: true } : { ok: false, reason: "no_membership" };
}

/** The practice's current public video, if one is approved. */
export async function getApprovedVideo(dentistId: string) {
  const db = await getDb();
  return db.practiceVideo.findFirst({ where: { dentistId, status: "APPROVED" }, orderBy: { reviewedAt: "desc" }, select: { id: true, contentType: true } });
}

/**
 * Phone alert through ntfy (https://ntfy.sh, or your own ntfy server). The topic
 * acts like a password: anyone who knows it can read the alerts, so the alert says
 * only that a video is waiting, with a button that opens the admin review page
 * (which needs an admin sign-in). Approving always happens on that page.
 *
 * Settings (Cloudflare secrets): NTFY_TOPIC (required to send), NTFY_SERVER
 * (default https://ntfy.sh), NTFY_TOKEN (optional access token).
 */
export async function sendReviewAlert(reviewUrl: string): Promise<"sent" | "not_configured" | "failed"> {
  const topic = process.env.NTFY_TOPIC?.trim();
  if (!topic) return "not_configured";
  const server = (process.env.NTFY_SERVER?.trim() || "https://ntfy.sh").replace(/\/$/, "");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (process.env.NTFY_TOKEN) headers.Authorization = `Bearer ${process.env.NTFY_TOKEN.trim()}`;
  try {
    const res = await fetch(server + "/", {
      method: "POST",
      headers,
      body: JSON.stringify({
        topic,
        title: "Smile 702: video to review",
        message: "A practice uploaded an intro video. Tap to watch and approve it.",
        tags: ["movie_camera"],
        priority: 4,
        click: reviewUrl,
        actions: [{ action: "view", label: "Review video", url: reviewUrl, clear: true }],
      }),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}
