import "server-only";
import { getDb } from "@/server/db";
import { REFERRAL_ELIGIBLE_STATUSES } from "@/lib/stripe-mapping";

/** Numbers for the admin overview and analytics pages. No patient identity anywhere here. */

export const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

export async function getOverview() {
  const db = await getDb();
  const since = daysAgo(30);
  const [
    totalPractices,
    activePractices,
    pendingReview,
    requests30,
    sentToPractices30,
    matchStatuses,
    activeSubs,
    paid30,
  ] = await Promise.all([
    db.dentist.count({ where: { status: { not: "ARCHIVED" } } }),
    db.dentist.count({ where: { status: "ACTIVE", verificationStatus: "VERIFIED" } }),
    db.dentist.count({ where: { verificationStatus: "PENDING" } }),
    db.referral.count({ where: { createdAt: { gte: since } } }),
    db.referral.count({ where: { createdAt: { gte: since }, mode: { not: "DIRECT" } } }),
    db.referralMatch.groupBy({ by: ["status"], where: { offeredAt: { gte: since } }, _count: true }),
    db.subscription.findMany({ where: { status: { in: REFERRAL_ELIGIBLE_STATUSES } }, select: { source: true, plan: { select: { monthlyPriceCents: true } } } }),
    db.billingInvoice.aggregate({ where: { paidAt: { gte: since } }, _sum: { amountPaidCents: true } }),
  ]);
  const count = (s: string) => matchStatuses.find((m) => m.status === s)?._count ?? 0;
  const answered = count("ACCEPTED") + count("DECLINED") + count("EXPIRED");
  const mrrCents = activeSubs.filter((s) => s.source === "stripe").reduce((sum, s) => sum + (s.plan.monthlyPriceCents ?? 0), 0);
  return {
    totalPractices,
    activePractices,
    pendingReview,
    requests30,
    sentToPractices30,
    acceptanceRate: answered ? count("ACCEPTED") / answered : null,
    activeMemberships: activeSubs.length,
    manualMemberships: activeSubs.filter((s) => s.source === "manual").length,
    mrrCents,
    paid30Cents: paid30._sum.amountPaidCents ?? 0,
  };
}

/** Patient requests per week for the last N weeks (oldest first). */
export async function requestsByWeek(weeks = 8) {
  const db = await getDb();
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - start.getUTCDay() - 7 * (weeks - 1)); // Sunday, N weeks back
  const rows = await db.referral.findMany({ where: { createdAt: { gte: start } }, select: { createdAt: true } });
  const buckets = Array.from({ length: weeks }, (_, i) => ({ weekStart: new Date(start.getTime() + i * 7 * 86_400_000), count: 0 }));
  for (const r of rows) {
    const i = Math.floor((r.createdAt.getTime() - start.getTime()) / (7 * 86_400_000));
    if (buckets[i]) buckets[i].count++;
  }
  return buckets;
}

export async function getAnalytics(days: number) {
  const db = await getDb();
  const since = daysAgo(days);
  const [visitorRows, pageViews, zipSearches, previews, referrals, matchStatuses, completed, topZips, topServices, topPages, invoices] = await Promise.all([
    db.analyticsEvent.groupBy({ by: ["visitorHash"], where: { type: "page_view", createdAt: { gte: since }, visitorHash: { not: null } }, _count: true }),
    db.analyticsEvent.count({ where: { type: "page_view", createdAt: { gte: since } } }),
    db.analyticsEvent.count({ where: { type: "zip_search", createdAt: { gte: since } } }),
    db.analyticsEvent.count({ where: { type: "match_preview", createdAt: { gte: since } } }),
    db.referral.groupBy({ by: ["mode"], where: { createdAt: { gte: since } }, _count: true }),
    db.referralMatch.groupBy({ by: ["status"], where: { offeredAt: { gte: since } }, _count: true }),
    db.referralMatch.count({ where: { offeredAt: { gte: since }, outcome: "COMPLETED" } }),
    db.analyticsEvent.groupBy({ by: ["zip"], where: { type: { in: ["zip_search", "match_preview"] }, createdAt: { gte: since }, zip: { not: null } }, _count: true, orderBy: { _count: { zip: "desc" } }, take: 8 }),
    db.referral.groupBy({ by: ["serviceId"], where: { createdAt: { gte: since } }, _count: true, orderBy: { _count: { serviceId: "desc" } }, take: 9 }),
    db.analyticsEvent.groupBy({ by: ["path"], where: { type: "page_view", createdAt: { gte: since } }, _count: true, orderBy: { _count: { path: "desc" } }, take: 8 }),
    db.billingInvoice.findMany({ where: { paidAt: { gte: since } }, select: { amountPaidCents: true, paidAt: true } }),
  ]);
  const services = await db.service.findMany({ select: { id: true, name: true } });
  const serviceName = new Map(services.map((s) => [s.id, s.name]));
  const m = (s: string) => matchStatuses.find((x) => x.status === s)?._count ?? 0;
  const totalReferrals = referrals.reduce((a, r) => a + r._count, 0);
  const sent = referrals.filter((r) => r.mode !== "DIRECT").reduce((a, r) => a + r._count, 0);
  const answered = m("ACCEPTED") + m("DECLINED") + m("EXPIRED");
  // Visitors are unique per day (the hash changes daily), so this is "visitor-days".
  return {
    days,
    visitors: visitorRows.length,
    pageViews,
    zipSearches,
    previews,
    totalReferrals,
    sentReferrals: sent,
    directReferrals: totalReferrals - sent,
    offers: m("OFFERED") + answered,
    accepted: m("ACCEPTED"),
    declined: m("DECLINED"),
    expired: m("EXPIRED"),
    pendingOffers: m("OFFERED"),
    completed,
    acceptanceRate: answered ? m("ACCEPTED") / answered : null,
    completionRate: m("ACCEPTED") ? completed / m("ACCEPTED") : null,
    // Capped: sample or staff-entered requests can outnumber guided searches.
    searchToRequest: previews ? Math.min(1, totalReferrals / previews) : null,
    topZips: topZips.map((z) => ({ zip: z.zip!, count: z._count })),
    topServices: topServices.map((s) => ({ name: serviceName.get(s.serviceId) ?? "Unknown", count: s._count })),
    topPages: topPages.map((p) => ({ path: p.path ?? "(unknown)", count: p._count })),
    revenueCents: invoices.reduce((a, i) => a + i.amountPaidCents, 0),
  };
}
