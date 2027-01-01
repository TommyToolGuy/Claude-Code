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
export type AlertResult =
  | { status: "sent"; httpStatus: number }
  | { status: "not_configured" | "bad_topic"; detail: string }
  | { status: "failed"; httpStatus?: number; detail: string };

/** ntfy topic names: letters, numbers, - and _, up to 64 characters. */
export const NTFY_TOPIC_RULE = /^[A-Za-z0-9_-]{1,64}$/;

/** A hint an admin can compare with the phone app, without showing the whole topic. */
export function topicHint(topic: string) {
  return topic.length <= 6 ? `${topic.length} characters` : `starts "${topic.slice(0, 3)}", ends "${topic.slice(-2)}", ${topic.length} characters`;
}

export async function sendNtfy(msg: { title: string; message: string; url: string; label: string }): Promise<AlertResult> {
  const topic = process.env.NTFY_TOPIC?.trim();
  if (!topic) return { status: "not_configured", detail: "NTFY_TOPIC isn't set for the running site." };
  if (!NTFY_TOPIC_RULE.test(topic))
    return { status: "bad_topic", detail: `The NTFY_TOPIC value isn't a valid ntfy topic (${topicHint(topic)}). Use only letters, numbers, - and _, up to 64 characters.` };
  const server = (process.env.NTFY_SERVER?.trim() || "https://ntfy.sh").replace(/\/$/, "");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (process.env.NTFY_TOKEN?.trim()) headers.Authorization = `Bearer ${process.env.NTFY_TOKEN.trim()}`;
  try {
    const res = await fetch(server + "/", {
      method: "POST",
      headers,
      body: JSON.stringify({
        topic,
        title: msg.title,
        message: msg.message,
        tags: ["movie_camera"],
        priority: 4,
        click: msg.url,
        actions: [{ action: "view", label: msg.label, url: msg.url, clear: true }],
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return { status: "sent", httpStatus: res.status };
    const body = (await res.text().catch(() => "")).slice(0, 300);
    console.error("ntfy refused the alert", res.status, body);
    return { status: "failed", httpStatus: res.status, detail: body || res.statusText };
  } catch (e) {
    console.error("ntfy alert failed", e);
    return { status: "failed", detail: (e as Error).message || "Couldn't reach the ntfy server." };
  }
}

export function sendReviewAlert(reviewUrl: string) {
  return sendNtfy({ title: "Smile 702: video to review", message: "A practice uploaded an intro video. Tap to watch and approve it.", url: reviewUrl, label: "Review video" });
}
