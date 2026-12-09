import "server-only";
import { afterOfferClosed, notifyPatientAccepted } from "@/server/referral-flow";
import { getDb } from "@/server/db";
import { getRequestMeta } from "@/server/request-meta";
import { deriveReferralStatus, FINAL_OUTCOMES } from "@/lib/referral-status";
import type { MatchOutcome, Prisma, PrismaClient } from "@/generated/prisma/client";
import type { PracticeContext } from "@/server/auth/practice";

type Tx = Prisma.TransactionClient | PrismaClient;

/**
 * Referral handling for the dentist portal.
 *
 * Privacy rules enforced here:
 * - A practice only ever sees matches where dentistId is its own.
 * - It sees a request only once it was actually sent (OFFERED or later), never
 *   backup matches the patient didn't approve.
 * - The patient's name and contact details appear only after the practice accepts,
 *   and each time they're shown an audit log entry is written.
 * - Declines and expiries do NOT pass the patient to another practice. The patient
 *   only agreed to share with the practices named on their request; asking them
 *   about the next practice needs a notification (Phase 6).
 */

export async function refreshReferralStatus(tx: Tx, referralId: string) {
  const r = await tx.referral.findUnique({
    where: { id: referralId },
    select: { status: true, matches: { select: { status: true, outcome: true } } },
  });
  if (!r) return;
  const next = deriveReferralStatus(r.status, r.matches);
  if (next !== r.status) {
    const closed = ["COMPLETED", "DECLINED_ALL", "EXPIRED"].includes(next);
    await tx.referral.update({ where: { id: referralId }, data: { status: next, closedAt: closed ? new Date() : null } });
    await tx.referralEvent.create({ data: { referralId, type: "status_changed", data: { from: r.status, to: next } } });
  }
}

/** Marks offers past their deadline as expired. Cheap; run when the inbox loads. */
export async function expireStaleOffers() {
  const db = await getDb();
  const stale = await db.referralMatch.findMany({
    where: { status: "OFFERED", expiresAt: { lt: new Date() } },
    select: { id: true, referralId: true },
    take: 200,
  });
  let expired = 0;
  for (const m of stale) {
    await db.$transaction(async (tx) => {
      const res = await tx.referralMatch.updateMany({ where: { id: m.id, status: "OFFERED" }, data: { status: "EXPIRED" } });
      if (!res.count) return;
      expired++;
      await tx.referralEvent.create({ data: { referralId: m.referralId, matchId: m.id, type: "expired" } });
      await refreshReferralStatus(tx, m.referralId);
      await afterOfferClosed(tx, m.referralId);
    });
  }
  return expired;
}

export type InboxTab = "new" | "active" | "history";

const listSelect = {
  id: true,
  status: true,
  outcome: true,
  offeredAt: true,
  respondedAt: true,
  expiresAt: true,
  distanceMiles: true,
  location: { select: { name: true, city: true, isPrimary: true } },
  referral: {
    select: {
      reference: true,
      zip: true,
      urgency: true,
      paymentPreference: true,
      mode: true,
      service: { select: { name: true } },
      insurancePlan: { select: { name: true } },
    },
  },
} satisfies Prisma.ReferralMatchSelect;

export async function listInbox(ctx: PracticeContext, tab: InboxTab) {
  await expireStaleOffers();
  const db = await getDb();
  const where: Prisma.ReferralMatchWhereInput =
    tab === "new"
      ? { status: "OFFERED" }
      : tab === "active"
        ? { status: "ACCEPTED", OR: [{ outcome: null }, { outcome: { notIn: FINAL_OUTCOMES } }] }
        : {
            OR: [
              { status: { in: ["DECLINED", "EXPIRED"] } },
              { status: "ACCEPTED", outcome: { in: FINAL_OUTCOMES } },
            ],
          };
  return db.referralMatch.findMany({
    where: { dentistId: ctx.dentistId, ...where },
    orderBy: tab === "new" ? [{ expiresAt: "asc" }] : [{ updatedAt: "desc" }],
    select: listSelect,
    take: 100,
  });
}

export async function inboxCounts(ctx: PracticeContext) {
  await expireStaleOffers();
  const db = await getDb();
  const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
  const [newCount, activeCount, acceptedThisMonth, receivedThisMonth] = await Promise.all([
    db.referralMatch.count({ where: { dentistId: ctx.dentistId, status: "OFFERED" } }),
    db.referralMatch.count({
      where: { dentistId: ctx.dentistId, status: "ACCEPTED", OR: [{ outcome: null }, { outcome: { notIn: FINAL_OUTCOMES } }] },
    }),
    db.referralMatch.count({ where: { dentistId: ctx.dentistId, status: "ACCEPTED", respondedAt: { gte: monthStart } } }),
    db.referralMatch.count({
      where: { dentistId: ctx.dentistId, status: { in: ["OFFERED", "ACCEPTED"] }, offeredAt: { gte: monthStart } },
    }),
  ]);
  return { newCount, activeCount, acceptedThisMonth, receivedThisMonth };
}

/** One referral for this practice. Patient identity only when accepted. */
export async function getPracticeReferral(ctx: PracticeContext, matchId: string) {
  await expireStaleOffers();
  const db = await getDb();
  const match = await db.referralMatch.findFirst({
    where: { id: matchId, dentistId: ctx.dentistId, status: { in: ["OFFERED", "ACCEPTED", "DECLINED", "EXPIRED"] } },
    select: {
      ...listSelect,
      declineReason: true,
      outcomeUpdatedAt: true,
      referralId: true,
      referral: {
        select: {
          ...listSelect.referral.select,
          submittedAt: true,
          patient: {
            select: { firstName: true, lastName: true, email: true, phone: true, preferredContact: true, deletedAt: true },
          },
        },
      },
      events: { orderBy: { createdAt: "asc" }, select: { type: true, createdAt: true, data: true } },
    },
  });
  if (!match) return null;

  const { patient, ...referral } = match.referral;
  const showIdentity = match.status === "ACCEPTED" && patient && !patient.deletedAt;
  if (showIdentity) {
    const meta = await getRequestMeta();
    await db.auditLog.create({
      data: {
        actorUserId: ctx.user.id,
        actorRole: ctx.user.role,
        action: "referral.patient_viewed",
        entityType: "referral",
        entityId: match.referralId,
        ipHash: meta.ipHash,
        metadata: { dentistId: ctx.dentistId, matchId: match.id },
      },
    });
  }
  return {
    ...match,
    referral,
    patient: showIdentity
      ? { firstName: patient.firstName, lastName: patient.lastName, email: patient.email, phone: patient.phone, preferredContact: patient.preferredContact }
      : null,
  };
}

type ActionResult = { ok: true } | { ok: false, error: string };

async function audit(tx: Tx, ctx: PracticeContext, action: string, referralId: string, metadata: Prisma.InputJsonValue) {
  const meta = await getRequestMeta();
  await tx.auditLog.create({
    data: { actorUserId: ctx.user.id, actorRole: ctx.user.role, action, entityType: "referral", entityId: referralId, ipHash: meta.ipHash, metadata },
  });
}

export async function acceptReferral(ctx: PracticeContext, matchId: string): Promise<ActionResult> {
  const db = await getDb();
  return db.$transaction(async (tx) => {
    const m = await tx.referralMatch.findFirst({
      where: { id: matchId, dentistId: ctx.dentistId },
      select: { id: true, status: true, expiresAt: true, referralId: true, referral: { select: { mode: true } } },
    });
    if (!m) return { ok: false, error: "We couldn't find that request." };
    if (m.status !== "OFFERED") return { ok: false, error: "This request can no longer be accepted." };
    if (m.expiresAt && m.expiresAt < new Date()) return { ok: false, error: "This request expired before it was accepted." };

    const res = await tx.referralMatch.updateMany({
      where: { id: m.id, status: "OFFERED" },
      data: { status: "ACCEPTED", respondedAt: new Date() },
    });
    if (!res.count) return { ok: false, error: "This request was just updated. Please refresh." };
    if (m.referral.mode === "EXCLUSIVE") {
      // The backups were never shared; they're no longer needed.
      await tx.referralMatch.updateMany({ where: { referralId: m.referralId, status: "PROPOSED" }, data: { status: "WITHDRAWN" } });
    }
    await tx.referralEvent.create({ data: { referralId: m.referralId, matchId: m.id, actorUserId: ctx.user.id, type: "accepted" } });
    await refreshReferralStatus(tx, m.referralId);
    await notifyPatientAccepted(tx, m.referralId);
    await audit(tx, ctx, "referral.accepted", m.referralId, { matchId: m.id, dentistId: ctx.dentistId });
    return { ok: true };
  });
}

export async function declineReferral(ctx: PracticeContext, matchId: string, reason: string): Promise<ActionResult> {
  const db = await getDb();
  return db.$transaction(async (tx) => {
    const m = await tx.referralMatch.findFirst({
      where: { id: matchId, dentistId: ctx.dentistId },
      select: { id: true, status: true, referralId: true },
    });
    if (!m) return { ok: false, error: "We couldn't find that request." };
    const res = await tx.referralMatch.updateMany({
      where: { id: m.id, status: "OFFERED" },
      data: { status: "DECLINED", respondedAt: new Date(), declineReason: reason },
    });
    if (!res.count) return { ok: false, error: "This request can no longer be declined." };
    await tx.referralEvent.create({
      data: { referralId: m.referralId, matchId: m.id, actorUserId: ctx.user.id, type: "declined", data: { reason } },
    });
    await refreshReferralStatus(tx, m.referralId);
    await afterOfferClosed(tx, m.referralId);
    await audit(tx, ctx, "referral.declined", m.referralId, { matchId: m.id, dentistId: ctx.dentistId, reason });
    return { ok: true };
  });
}

export async function updateReferralOutcome(ctx: PracticeContext, matchId: string, outcome: MatchOutcome): Promise<ActionResult> {
  const db = await getDb();
  return db.$transaction(async (tx) => {
    const m = await tx.referralMatch.findFirst({
      where: { id: matchId, dentistId: ctx.dentistId, status: "ACCEPTED" },
      select: { id: true, referralId: true, outcome: true },
    });
    if (!m) return { ok: false, error: "Only accepted requests can be updated." };
    await tx.referralMatch.update({ where: { id: m.id }, data: { outcome, outcomeUpdatedAt: new Date() } });
    await tx.referralEvent.create({
      data: { referralId: m.referralId, matchId: m.id, actorUserId: ctx.user.id, type: "outcome_updated", data: { from: m.outcome, to: outcome } },
    });
    await refreshReferralStatus(tx, m.referralId);
    await audit(tx, ctx, "referral.outcome_updated", m.referralId, { matchId: m.id, outcome });
    return { ok: true };
  });
}
