import "server-only";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { siteOrigin } from "@/server/site";
import { refreshReferralStatus } from "@/server/portal/referrals";
import { createPatientLink, deliverSoon, patientMessages, practiceMessages, queueMessages } from "@/server/notify";

type Tx = Prisma.TransactionClient | PrismaClient;

/**
 * What happens around a referral offer: telling the practice, telling the
 * patient, and asking the patient (never assuming) before a backup practice
 * gets their details. Every function runs inside the caller's transaction and
 * schedules its messages to go out after the response.
 */

/** Tells each practice that it has a new request (no patient details in the message). */
export async function notifyPracticesOffered(tx: Tx, matches: { id: string; dentistId: string }[], expiresHours: number) {
  const origin = await siteOrigin();
  const ids: string[] = [];
  for (const m of matches) {
    const msgs = await practiceMessages(tx, m.dentistId, "practice_new_request", { link: `${origin}/dashboard/referrals/${m.id}`, expiresHours }, { sms: true });
    ids.push(...(await queueMessages(tx, msgs)));
  }
  deliverSoon(ids);
}

/** Confirmation to the patient with their private link. */
export async function notifyPatientReceived(tx: Tx, referralId: string, reference: string) {
  const link = await createPatientLink(tx, referralId, await siteOrigin());
  deliverSoon(await queueMessages(tx, await patientMessages(tx, referralId, "patient_request_received", { reference, link })));
}

export async function notifyPatientAccepted(tx: Tx, referralId: string) {
  const r = await tx.referral.findUnique({ where: { id: referralId }, select: { reference: true } });
  if (!r) return;
  const link = await createPatientLink(tx, referralId, await siteOrigin());
  deliverSoon(await queueMessages(tx, await patientMessages(tx, referralId, "patient_request_accepted", { reference: r.reference, link })));
}

/**
 * Call after an offer is declined, expires or is withdrawn. If no practice is
 * still considering the request, asks the patient to choose a backup practice
 * (if there is one) or tells them no practice could take it. Sends at most one
 * such message per round of offers.
 */
export async function afterOfferClosed(tx: Tx, referralId: string) {
  const r = await tx.referral.findUnique({
    where: { id: referralId },
    select: {
      reference: true,
      status: true,
      patient: { select: { deletedAt: true } },
      matches: { select: { status: true, offeredAt: true } },
      events: { where: { type: { in: ["patient_asked_to_choose", "patient_told_no_match"] } }, orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
    },
  });
  if (!r || !r.patient || r.patient.deletedAt || r.status === "CANCELLED") return;
  if (r.matches.some((m) => m.status === "OFFERED" || m.status === "ACCEPTED")) return;
  const lastOffer = Math.max(0, ...r.matches.map((m) => m.offeredAt?.getTime() ?? 0));
  const lastAsked = r.events[0]?.createdAt.getTime() ?? 0;
  if (lastAsked > lastOffer) return;

  const hasBackup = r.matches.some((m) => m.status === "PROPOSED");
  const link = await createPatientLink(tx, referralId, await siteOrigin());
  const template = hasBackup ? "patient_choose_next" : "patient_no_match";
  await tx.referralEvent.create({ data: { referralId, type: hasBackup ? "patient_asked_to_choose" : "patient_told_no_match" } });
  deliverSoon(await queueMessages(tx, await patientMessages(tx, referralId, template, { reference: r.reference, link })));
}

/**
 * Sends the request to a backup practice the patient (or an admin, after the
 * patient agreed by phone) chose. Records the consent with the exact wording.
 */
export async function offerBackup(
  tx: Tx,
  opts: {
    matchId: string;
    expiresHours: number;
    consent: { text: string; version: string; ipHash?: string | null; userAgent?: string | null };
    via: "patient_link" | "admin_after_verbal_consent";
    actorUserId?: string;
  },
): Promise<{ ok: true; practiceName: string; referralId: string } | { ok: false; error: string }> {
  const m = await tx.referralMatch.findUnique({
    where: { id: opts.matchId },
    include: { dentist: { select: { practiceName: true, status: true } }, referral: { select: { id: true, patientId: true, status: true, patient: { select: { deletedAt: true } } } } },
  });
  if (!m || m.status !== "PROPOSED") return { ok: false, error: "That practice is no longer available for this request." };
  if (!m.referral.patientId || m.referral.patient?.deletedAt) return { ok: false, error: "This request has no patient contact details to share." };
  if (m.referral.status === "CANCELLED") return { ok: false, error: "This request was cancelled." };
  if (m.dentist.status !== "ACTIVE") return { ok: false, error: "That practice isn't currently taking requests." };
  const open = await tx.referralMatch.count({ where: { referralId: m.referralId, status: { in: ["OFFERED", "ACCEPTED"] } } });
  if (open > 0 && opts.via === "patient_link") return { ok: false, error: "A practice is already handling this request." };

  const now = new Date();
  const res = await tx.referralMatch.updateMany({
    where: { id: m.id, status: "PROPOSED" },
    data: { status: "OFFERED", offeredAt: now, expiresAt: new Date(now.getTime() + opts.expiresHours * 3_600_000), reminderSentAt: null },
  });
  if (!res.count) return { ok: false, error: "That practice is no longer available for this request." };
  await tx.consentRecord.create({
    data: {
      patientId: m.referral.patientId,
      referralId: m.referral.id,
      dentistId: m.dentistId,
      type: "SHARE_WITH_PRACTICE",
      granted: true,
      version: opts.consent.version,
      textSnapshot: opts.consent.text,
      ipHash: opts.consent.ipHash ?? null,
      userAgent: opts.consent.userAgent ?? null,
    },
  });
  await tx.referralEvent.create({ data: { referralId: m.referral.id, matchId: m.id, actorUserId: opts.actorUserId ?? null, type: "offered", data: { via: opts.via } } });
  await tx.referral.update({ where: { id: m.referral.id }, data: { closedAt: null } });
  await refreshReferralStatus(tx, m.referral.id);
  await notifyPracticesOffered(tx, [{ id: m.id, dentistId: m.dentistId }], opts.expiresHours);
  return { ok: true, practiceName: m.dentist.practiceName, referralId: m.referral.id };
}

/**
 * Deletes a patient's identity (name, email, phone), stops all sharing and
 * tells practices that already received it to delete it too (Nevada NRS
 * 603A.515). The anonymous request stays for statistics.
 */
export async function erasePatient(tx: Tx, patientId: string, actor: { userId?: string | null; via: string; notifyPractices?: boolean }) {
  const now = new Date();
  const referrals = await tx.referral.findMany({
    where: { patientId },
    select: { id: true, matches: { where: { status: "ACCEPTED" }, select: { id: true, dentistId: true } } },
  });
  await tx.patient.update({
    where: { id: patientId },
    data: { firstName: "Deleted", lastName: "patient", email: null, phone: null, preferredContact: null, zip: null, deletedAt: now },
  });
  await tx.consentRecord.updateMany({ where: { patientId, revokedAt: null }, data: { revokedAt: now } });
  const origin = await siteOrigin();
  const ids: string[] = [];
  for (const r of referrals) {
    await tx.referralMatch.updateMany({ where: { referralId: r.id, status: { in: ["OFFERED", "PROPOSED"] } }, data: { status: "WITHDRAWN" } });
    await tx.patientAccessToken.deleteMany({ where: { referralId: r.id } });
    // Unsent messages to the patient are dropped.
    await tx.notification.updateMany({
      where: { referralId: r.id, status: { in: ["QUEUED", "FAILED"] } },
      data: { status: "FAILED", recipient: null, payload: {}, attempts: 99, error: "Cancelled: patient data deleted" },
    });
    await tx.referralEvent.create({ data: { referralId: r.id, actorUserId: actor.userId ?? null, type: "patient_data_deleted", data: { via: actor.via } } });
    for (const m of actor.notifyPractices === false ? [] : r.matches) {
      ids.push(...(await queueMessages(tx, await practiceMessages(tx, m.dentistId, "practice_patient_deleted", { link: `${origin}/dashboard/referrals/${m.id}` }))));
    }
    await refreshReferralStatus(tx, r.id);
  }
  deliverSoon(ids);
  return referrals.length;
}
