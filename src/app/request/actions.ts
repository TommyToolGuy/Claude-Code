"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDb } from "@/server/db";
import { resolvePatientToken } from "@/server/patient-access";
import { erasePatient, offerBackup } from "@/server/referral-flow";
import { getActiveMatchingConfig } from "@/server/matching";
import { CONSENT_VERSION, shareConsentText } from "@/content/consent";
import type { FormState } from "@/lib/form-state";

const EXPIRED: FormState = { ok: false, error: "This link has expired. Please call us and we'll help." };

async function auth(data: FormData) {
  const token = String(data.get("token") ?? "");
  const t = await resolvePatientToken(token);
  return t ? { ...t, token } : null;
}

/** The patient picks a backup practice and agrees to share their details with it. */
export async function chooseBackupAction(_prev: FormState, data: FormData): Promise<FormState> {
  const t = await auth(data);
  if (!t) return EXPIRED;
  const matchId = String(data.get("matchId") ?? "");
  if (data.get("agree") !== "on") {
    return { ok: false, error: "Please agree before we share your details.", fieldErrors: { agree: "We only share your details with the practice you agree to." } };
  }
  const db = await getDb();
  const m = await db.referralMatch.findFirst({ where: { id: matchId, referralId: t.referralId }, select: { id: true, dentist: { select: { practiceName: true } } } });
  if (!m) return { ok: false, error: "That practice is no longer available. Please refresh the page." };
  const config = await getActiveMatchingConfig();
  const res = await db.$transaction((tx) =>
    offerBackup(tx, {
      matchId: m.id,
      expiresHours: config.offerExpiryHours,
      consent: { text: shareConsentText([m.dentist.practiceName]), version: CONSENT_VERSION, ipHash: t.meta.ipHash, userAgent: t.meta.userAgent },
      via: "patient_link",
    }),
  );
  if (!res.ok) return { ok: false, error: res.error };
  revalidatePath(`/request/${t.token}`);
  return { ok: true, message: `We sent your request to ${res.practiceName}. They'll contact you to schedule.` };
}

export async function cancelMyRequestAction(_prev: FormState, data: FormData): Promise<FormState> {
  const t = await auth(data);
  if (!t) return EXPIRED;
  const db = await getDb();
  await db.$transaction(async (tx) => {
    await tx.referralMatch.updateMany({ where: { referralId: t.referralId, status: { in: ["OFFERED", "PROPOSED"] } }, data: { status: "WITHDRAWN" } });
    await tx.referral.update({ where: { id: t.referralId }, data: { status: "CANCELLED", closedAt: new Date() } });
    await tx.referralEvent.create({ data: { referralId: t.referralId, type: "cancelled", data: { by: "patient" } } });
    await tx.auditLog.create({ data: { action: "referral.cancelled_by_patient", entityType: "referral", entityId: t.referralId, ipHash: t.meta.ipHash } });
  });
  revalidatePath(`/request/${t.token}`);
  return { ok: true, message: "Your request was cancelled. Practices that hadn't answered can no longer see it." };
}

/** Nevada NRS 603A.515: delete the patient's data and stop all sharing. */
export async function deleteMyDataAction(_prev: FormState, data: FormData): Promise<FormState> {
  const t = await auth(data);
  if (!t) return EXPIRED;
  if (data.get("confirm") !== "on") {
    return { ok: false, error: "Please confirm first.", fieldErrors: { confirm: "Tick the box to confirm you want your information deleted." } };
  }
  const db = await getDb();
  const r = await db.referral.findUnique({ where: { id: t.referralId }, select: { patientId: true } });
  if (r?.patientId) {
    await db.$transaction(async (tx) => {
      await erasePatient(tx, r.patientId!, { via: "patient_link" });
      await tx.referral.updateMany({ where: { patientId: r.patientId, status: { notIn: ["CANCELLED", "COMPLETED", "ACCEPTED", "APPOINTMENT_SCHEDULED"] } }, data: { status: "CANCELLED", closedAt: new Date() } });
      await tx.auditLog.create({ data: { action: "patient.deleted_by_patient", entityType: "referral", entityId: t.referralId, ipHash: t.meta.ipHash } });
    });
  }
  redirect("/request/deleted");
}
