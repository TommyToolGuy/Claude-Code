import "server-only";
import { getDb } from "@/server/db";
import { expireStaleOffers } from "@/server/portal/referrals";
import { erasePatient } from "@/server/referral-flow";
import { deliverDue, deliverSoon, practiceMessages, queueMessages } from "@/server/notify";
import { pruneRateLimits } from "@/server/rate-limit";
import { siteOrigin } from "@/server/site";

const DAY = 86_400_000;
const REMIND_BEFORE_HOURS = 12;

/**
 * Housekeeping that runs every 15 minutes (Cloudflare Cron Trigger, or any
 * scheduler that calls POST /api/cron). Each step is safe to run repeatedly.
 */
export async function runScheduledJobs() {
  const db = await getDb();
  const now = Date.now();
  const out: Record<string, number> = {};

  // Steps 1 and 2 email links, so they need the site's address (SITE_URL on Cloudflare).
  // If it's missing they wait for the next run instead of sending broken links,
  // and the other steps still run.
  let origin: string | null = null;
  try {
    origin = await siteOrigin();
  } catch (e) {
    console.error("scheduled jobs: skipping offer expiry and reminders:", (e as Error).message);
    out.skippedNoSiteUrl = 1;
  }

  // 1. Offers past their deadline expire; patients are asked before anyone else gets their details.
  out.expiredOffers = origin ? await expireStaleOffers() : 0;

  // 2. One reminder to practices whose offer is about to expire.
  const dueSoon = !origin ? [] : await db.referralMatch.findMany({
    where: { status: "OFFERED", reminderSentAt: null, expiresAt: { gt: new Date(now), lt: new Date(now + REMIND_BEFORE_HOURS * 3_600_000) } },
    select: { id: true, dentistId: true, expiresAt: true },
    take: 100,
  });
  for (const m of dueSoon) {
    const hoursLeft = Math.max(1, Math.round((m.expiresAt!.getTime() - now) / 3_600_000));
    await db.$transaction(async (tx) => {
      const claimed = await tx.referralMatch.updateMany({ where: { id: m.id, reminderSentAt: null }, data: { reminderSentAt: new Date() } });
      if (!claimed.count) return;
      deliverSoon(await queueMessages(tx, await practiceMessages(tx, m.dentistId, "practice_offer_reminder", { link: `${origin}/dashboard/referrals/${m.id}`, hoursLeft }, { sms: true })));
    });
  }
  out.reminders = dueSoon.length;

  // 3. Send new messages and retry failed ones.
  out.messagesSent = await deliverDue(100);

  // 4. Delete patient identity past its retention date (24 months).
  const expired = await db.patient.findMany({ where: { deletedAt: null, dataRetentionUntil: { lt: new Date(now) } }, select: { id: true }, take: 200 });
  for (const p of expired) await db.$transaction((tx) => erasePatient(tx, p.id, { via: "retention", notifyPractices: false }));
  if (expired.length) await db.auditLog.create({ data: { action: "patient.retention_purge", entityType: "patient", metadata: { count: expired.length, by: "scheduled_job" } } });
  out.patientsPurged = expired.length;

  // 5. Clean up expired sign-in and link records, and old personal data in support records.
  out.sessionsDeleted = (await db.session.deleteMany({ where: { expiresAt: { lt: new Date(now - 30 * DAY) } } })).count;
  out.patientLinksDeleted = (await db.patientAccessToken.deleteMany({ where: { expiresAt: { lt: new Date(now) } } })).count;
  out.resetTokensDeleted = (await db.passwordResetToken.deleteMany({ where: { expiresAt: { lt: new Date(now - 7 * DAY) } } })).count;
  out.rateLimitsDeleted = await pruneRateLimits();
  out.privacyRequestsDeleted = (await db.privacyRequest.deleteMany({ where: { completedAt: { lt: new Date(now - 730 * DAY) } } })).count;
  out.contactMessagesDeleted = (await db.contactMessage.deleteMany({ where: { createdAt: { lt: new Date(now - 365 * DAY) } } })).count;

  return out;
}
