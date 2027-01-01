"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/server/db";
import { adminCan, type SessionUser } from "@/server/auth/session";
import { hashPassword } from "@/server/auth/password";
import { getRequestMeta } from "@/server/request-meta";
import { syncPlanToStripe } from "@/server/billing/stripe";
import { refreshReferralStatus } from "@/server/portal/referrals";
import { getActiveMatchingConfig } from "@/server/matching";
import { afterOfferClosed, erasePatient, offerBackup } from "@/server/referral-flow";
import { deliverSoon, practiceMessages, queueMessages } from "@/server/notify";
import { siteOrigin } from "@/server/site";
import { deleteVideo } from "@/server/video-storage";
import { sendNtfy } from "@/server/videos";
import type { TemplateName } from "@/lib/notification-templates";
import { passwordSchema } from "@/lib/dentist-forms";
import { formObject, invalid, type FormState } from "@/lib/form-state";
import type { Permission } from "@/lib/permissions";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Admin actions. Each one re-checks the admin's permission on the server and
 * writes an audit log entry.
 */

const LICENSE_SOURCE = "Nevada State Board of Dental Examiners license lookup";
const id = z.string().regex(/^[a-z0-9]{20,40}$/);
const DENIED: FormState = { ok: false, error: "Your admin role doesn't allow this." };

async function audit(admin: SessionUser, action: string, entityType: string, entityId: string | null, metadata?: Prisma.InputJsonValue) {
  const db = await getDb();
  const meta = await getRequestMeta();
  await db.auditLog.create({ data: { actorUserId: admin.id, actorRole: "ADMIN", action, entityType, entityId, ipHash: meta.ipHash, metadata } });
}

async function guard(p: Permission) {
  return adminCan(p);
}

// ───────────── Verification ─────────────

/** Approve after checking each dentist's license by hand on the Nevada board's site. */
export async function approvePracticeAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("dentists.manage");
  if (!admin) return DENIED;
  const dentistId = id.safeParse(data.get("dentistId"));
  if (!dentistId.success) return { ok: false, error: "Practice not found." };
  const notes = String(data.get("notes") ?? "").trim().slice(0, 2000) || null;

  const db = await getDb();
  const practice = await db.dentist.findUnique({ where: { id: dentistId.data }, include: { providers: true } });
  if (!practice) return { ok: false, error: "Practice not found." };

  const fieldErrors: Record<string, string> = {};
  const updates: { id: string; expires: Date | null }[] = [];
  for (const p of practice.providers) {
    if (p.verificationStatus === "VERIFIED") continue;
    if (data.get(`license.${p.id}`) !== "on") fieldErrors[`license.${p.id}`] = "Confirm this license on the Nevada board's website first.";
    const raw = String(data.get(`expires.${p.id}`) ?? "");
    const expires = raw ? new Date(`${raw}T00:00:00Z`) : null;
    if (expires && (Number.isNaN(expires.getTime()) || expires < new Date())) fieldErrors[`expires.${p.id}`] = "This date has passed. An expired license can't be approved.";
    updates.push({ id: p.id, expires });
  }
  if (Object.keys(fieldErrors).length) return { ok: false, error: "Check every license before approving.", fieldErrors };

  const now = new Date();
  await db.$transaction([
    ...updates.map((u) =>
      db.practiceProvider.update({
        where: { id: u.id },
        data: { verificationStatus: "VERIFIED", verifiedAt: now, verificationSource: LICENSE_SOURCE, licenseExpiresAt: u.expires },
      }),
    ),
    db.dentist.update({
      where: { id: practice.id },
      data: {
        verificationStatus: "VERIFIED",
        verifiedAt: now,
        verificationNotes: notes,
        reviewMessage: null,
        ...(practice.status === "PENDING_REVIEW" || practice.status === "DRAFT" ? { status: "ACTIVE" } : {}),
      },
    }),
  ]);
  await notifyPractice(practice.id, "practice_verification_approved", "/dashboard");
  await audit(admin, "practice.verified", "dentist", practice.id, { providersVerified: updates.length, source: LICENSE_SOURCE });
  revalidatePath("/admin", "layout");
  return { ok: true, redirectTo: "/admin/verifications?approved=1" };
}

export async function rejectPracticeAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("dentists.manage");
  if (!admin) return DENIED;
  const dentistId = id.safeParse(data.get("dentistId"));
  if (!dentistId.success) return { ok: false, error: "Practice not found." };
  const message = String(data.get("message") ?? "").trim().slice(0, 1000);
  if (message.length < 10) return { ok: false, error: "Tell the practice what to fix.", fieldErrors: { message: "Write a short message the practice will see." } };
  const db = await getDb();
  const res = await db.dentist.updateMany({ where: { id: dentistId.data, verificationStatus: "PENDING" }, data: { verificationStatus: "REJECTED", reviewMessage: message } });
  if (!res.count) return { ok: false, error: "Only practices waiting for review can be sent back." };
  await notifyPractice(dentistId.data, "practice_verification_rejected", "/dashboard/verification");
  await audit(admin, "practice.verification_rejected", "dentist", dentistId.data);
  revalidatePath("/admin", "layout");
  return { ok: true, redirectTo: "/admin/verifications?returned=1" };
}

// ───────────── Practices ─────────────

const practiceEditSchema = z.object({
  dentistId: id,
  practiceName: z.string().trim().min(2, "Enter the practice name.").max(120),
  phone: z.string().trim().max(30).optional(),
  website: z.string().trim().max(200).optional(),
  description: z.string().trim().max(1500).optional(),
  monthlyReferralCapacity: z.coerce.number().int().min(1).max(500),
  verificationNotes: z.string().trim().max(2000).optional(),
});

export async function updatePracticeAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("dentists.manage");
  if (!admin) return DENIED;
  const parsed = practiceEditSchema.safeParse(formObject(data));
  if (!parsed.success) return invalid(parsed.error);
  const { dentistId, ...v } = parsed.data;
  const db = await getDb();
  await db.dentist.update({
    where: { id: dentistId },
    data: {
      practiceName: v.practiceName,
      phone: v.phone || null,
      website: v.website || null,
      description: v.description || null,
      monthlyReferralCapacity: v.monthlyReferralCapacity,
      verificationNotes: v.verificationNotes || null,
    },
  });
  await audit(admin, "practice.admin_edited", "dentist", dentistId);
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Practice saved." };
}

const STATUS_CHANGES = ["ACTIVE", "PAUSED", "SUSPENDED", "ARCHIVED"] as const;

export async function setPracticeStatusAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("dentists.manage");
  if (!admin) return DENIED;
  const dentistId = id.safeParse(data.get("dentistId"));
  const status = z.enum(STATUS_CHANGES).safeParse(data.get("status"));
  const reason = String(data.get("reason") ?? "").trim().slice(0, 500);
  if (!dentistId.success || !status.success) return { ok: false, error: "Choose a status." };
  if ((status.data === "SUSPENDED" || status.data === "ARCHIVED") && reason.length < 5) {
    return { ok: false, error: "Add a short reason.", fieldErrors: { reason: "Required when suspending or archiving." } };
  }
  const db = await getDb();
  const d = await db.dentist.findUnique({ where: { id: dentistId.data }, select: { verificationStatus: true } });
  if (!d) return { ok: false, error: "Practice not found." };
  if (status.data === "ACTIVE" && d.verificationStatus !== "VERIFIED") return { ok: false, error: "Verify the practice before making it live." };
  await db.dentist.update({ where: { id: dentistId.data }, data: { status: status.data } });
  // Open requests to a suspended or archived practice are withdrawn so they don't sit unanswered.
  if (status.data === "SUSPENDED" || status.data === "ARCHIVED") {
    const open = await db.referralMatch.findMany({ where: { dentistId: dentistId.data, status: "OFFERED" }, select: { id: true, referralId: true } });
    for (const m of open) {
      await db.referralMatch.update({ where: { id: m.id }, data: { status: "WITHDRAWN" } });
      await db.referralEvent.create({
        data: { referralId: m.referralId, matchId: m.id, actorUserId: admin.id, type: "withdrawn", data: { reason: `practice ${status.data.toLowerCase()}` } },
      });
      await refreshReferralStatus(db, m.referralId);
      // The patient chooses whether another practice gets their details.
      await afterOfferClosed(db, m.referralId);
    }
  }
  await audit(admin, "practice.status_changed", "dentist", dentistId.data, { status: status.data, reason });
  revalidatePath("/admin", "layout");
  return { ok: true, message: `Status changed to ${status.data.toLowerCase()}.` };
}

/** A membership arranged outside Stripe (e.g. a founding member paying by invoice, or a free trial). */
export async function grantMembershipAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("billing.manage");
  if (!admin) return DENIED;
  const parsed = z
    .object({
      dentistId: id,
      planId: id,
      months: z.coerce.number().int().min(0).max(36),
      notes: z.string().trim().min(3, "Say why (e.g. founding member, paid by check).").max(500),
    })
    .safeParse(formObject(data));
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const db = await getDb();
  const existing = await db.subscription.findFirst({ where: { dentistId: v.dentistId, status: { in: ["ACTIVE", "TRIALING", "PAST_DUE"] } } });
  if (existing) return { ok: false, error: "This practice already has an active membership. End it first." };
  const now = new Date();
  const end = v.months ? new Date(now.getTime() + v.months * 30 * 86_400_000) : null;
  await db.subscription.create({
    data: { dentistId: v.dentistId, planId: v.planId, status: "ACTIVE", source: "manual", notes: v.notes, currentPeriodStart: now, currentPeriodEnd: end },
  });
  await audit(admin, "billing.manual_membership_granted", "dentist", v.dentistId, { planId: v.planId, months: v.months, notes: v.notes });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Membership added." };
}

export async function endManualMembershipAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("billing.manage");
  if (!admin) return DENIED;
  const subId = id.safeParse(data.get("subscriptionId"));
  if (!subId.success) return { ok: false, error: "Membership not found." };
  const db = await getDb();
  const sub = await db.subscription.findUnique({ where: { id: subId.data } });
  if (!sub) return { ok: false, error: "Membership not found." };
  if (sub.source !== "manual") return { ok: false, error: "Stripe memberships are cancelled in Stripe, or by the practice from its billing page." };
  await db.subscription.update({ where: { id: sub.id }, data: { status: "CANCELED", canceledAt: new Date(), currentPeriodEnd: new Date() } });
  await audit(admin, "billing.manual_membership_ended", "dentist", sub.dentistId, { subscriptionId: sub.id });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Membership ended." };
}

// ───────────── Featured spots ─────────────

/** Paid Featured spot: home page row and the "Sponsored" box above search results. */
export async function setFeaturedAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("billing.manage");
  if (!admin) return DENIED;
  const dentistId = id.safeParse(data.get("dentistId"));
  const months = z.coerce.number().int().min(0).max(12).safeParse(data.get("months"));
  if (!dentistId.success || !months.success) return { ok: false, error: "Choose how long to feature the practice." };
  const db = await getDb();
  const d = await db.dentist.findUnique({ where: { id: dentistId.data }, select: { status: true, verificationStatus: true, featuredSince: true, featuredUntil: true } });
  if (!d) return { ok: false, error: "Practice not found." };
  const now = new Date();
  if (months.data === 0) {
    await db.dentist.update({ where: { id: dentistId.data }, data: { featuredUntil: now } });
    await audit(admin, "practice.featured_ended", "dentist", dentistId.data);
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Featured spot ended." };
  }
  if (d.status !== "ACTIVE" || d.verificationStatus !== "VERIFIED") return { ok: false, error: "Only live, verified practices can be featured." };
  const stillFeatured = d.featuredUntil && d.featuredUntil > now;
  const start = stillFeatured && d.featuredSince ? d.featuredSince : now;
  const from = stillFeatured ? d.featuredUntil! : now;
  const until = new Date(from.getTime() + months.data * 30 * 86_400_000);
  await db.dentist.update({ where: { id: dentistId.data }, data: { featuredSince: start, featuredUntil: until } });
  await audit(admin, "practice.featured_set", "dentist", dentistId.data, { months: months.data, until: until.toISOString() });
  revalidatePath("/admin", "layout");
  return { ok: true, message: `Featured until ${until.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" })}.` };
}

// ───────────── Intro videos ─────────────

export async function reviewVideoAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("dentists.manage");
  if (!admin) return DENIED;
  const videoId = id.safeParse(data.get("videoId"));
  const decision = z.enum(["approve", "reject"]).safeParse(data.get("decision"));
  const note = String(data.get("note") ?? "").trim().slice(0, 500);
  if (!videoId.success || !decision.success) return { ok: false, error: "Choose approve or reject." };
  if (decision.data === "reject" && note.length < 5) return { ok: false, error: "Add a short reason for the practice.", fieldErrors: { note: "The practice sees this." } };
  const db = await getDb();
  const v = await db.practiceVideo.findUnique({ where: { id: videoId.data } });
  if (!v || v.status !== "PENDING") return { ok: false, error: "This video has already been reviewed or replaced." };
  const now = new Date();
  let removed: string[] = [];
  if (decision.data === "approve") {
    const old = await db.practiceVideo.findMany({ where: { dentistId: v.dentistId, status: "APPROVED" }, select: { id: true, storageKey: true } });
    await db.$transaction([
      db.practiceVideo.updateMany({ where: { id: { in: old.map((o) => o.id) } }, data: { status: "REPLACED" } }),
      db.practiceVideo.update({ where: { id: v.id }, data: { status: "APPROVED", reviewedById: admin.id, reviewedAt: now, reviewNote: note || null } }),
    ]);
    removed = old.map((o) => o.storageKey);
  } else {
    await db.practiceVideo.update({ where: { id: v.id }, data: { status: "REJECTED", reviewedById: admin.id, reviewedAt: now, reviewNote: note } });
    removed = [v.storageKey]; // a rejected video is never shown, so the file isn't kept
  }
  for (const key of removed) await deleteVideo(key).catch(() => {});
  await audit(admin, decision.data === "approve" ? "practice.video_approved" : "practice.video_rejected", "practice_video", v.id, { dentistId: v.dentistId, note });
  revalidatePath("/admin", "layout");
  return { ok: true, message: decision.data === "approve" ? "Approved. It's live on the practice's profile." : "Rejected. The practice can see your reason." };
}

/** Sends a test phone alert and shows exactly what ntfy answered. */
export async function testPhoneAlertAction(): Promise<FormState> {
  const admin = await guard("dentists.manage");
  if (!admin) return DENIED;
  const r = await sendNtfy({ title: "Smile 702: test alert", message: "Phone alerts are working. Tap to open the video queue.", url: `${await siteOrigin()}/admin/videos`, label: "Open queue" });
  await audit(admin, "alerts.test_sent", "ntfy", null, { status: r.status, ...("httpStatus" in r && r.httpStatus ? { httpStatus: r.httpStatus } : {}) });
  if (r.status === "sent") return { ok: true, message: `ntfy accepted the test alert (HTTP ${r.httpStatus}). If your phone shows nothing, the topic in the app doesn't match NTFY_TOPIC.` };
  if (r.status === "failed") return { ok: false, error: `ntfy didn't accept it${r.httpStatus ? ` (HTTP ${r.httpStatus})` : ""}: ${r.detail}` };
  return { ok: false, error: r.detail };
}

// ───────────── Referrals ─────────────

export async function cancelReferralAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("referrals.manage");
  if (!admin) return DENIED;
  const referralId = id.safeParse(data.get("referralId"));
  if (!referralId.success) return { ok: false, error: "Request not found." };
  const reason = String(data.get("reason") ?? "").trim().slice(0, 300) || "Cancelled by admin";
  const db = await getDb();
  await db.$transaction([
    db.referralMatch.updateMany({ where: { referralId: referralId.data, status: { in: ["OFFERED", "PROPOSED"] } }, data: { status: "WITHDRAWN" } }),
    db.referral.update({ where: { id: referralId.data }, data: { status: "CANCELLED", closedAt: new Date() } }),
    db.referralEvent.create({ data: { referralId: referralId.data, actorUserId: admin.id, type: "cancelled", data: { reason } } }),
  ]);
  await audit(admin, "referral.cancelled", "referral", referralId.data, { reason });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Request cancelled. Open offers were withdrawn." };
}

/**
 * Sends a request to a backup practice after the patient agreed by phone.
 * The consent is recorded with the admin's email and the exact wording.
 */
export async function offerBackupAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("referrals.manage");
  if (!admin) return DENIED;
  const matchId = id.safeParse(data.get("matchId"));
  if (!matchId.success) return { ok: false, error: "Match not found." };
  if (data.get("patientAgreed") !== "on") {
    return { ok: false, error: "Confirm the patient agreed.", fieldErrors: { patientAgreed: "The patient must agree before their details are shared." } };
  }
  const db = await getDb();
  const m = await db.referralMatch.findUnique({
    where: { id: matchId.data },
    include: { dentist: { select: { practiceName: true, status: true } }, referral: { select: { id: true, patientId: true, status: true } } },
  });
  if (!m || m.status !== "PROPOSED") return { ok: false, error: "Only backup matches that haven't been sent can be offered." };
  if (!m.referral.patientId) return { ok: false, error: "This request has no patient contact details to share." };
  if (m.referral.status === "CANCELLED") return { ok: false, error: "This request was cancelled." };
  if (m.dentist.status !== "ACTIVE") return { ok: false, error: "That practice isn't currently taking requests." };

  const config = await getActiveMatchingConfig();
  const now = new Date();
  const text = `The patient agreed by phone on ${now.toISOString().slice(0, 10)} that Smile 702 may share their name, contact details and request details with ${m.dentist.practiceName} so the practice can contact them about scheduling. Recorded by ${admin.email}.`;
  const meta = await getRequestMeta();
  const res = await db.$transaction((tx) =>
    offerBackup(tx, {
      matchId: m.id,
      expiresHours: config.offerExpiryHours,
      consent: { text, version: "verbal-admin-1", ipHash: meta.ipHash },
      via: "admin_after_verbal_consent",
      actorUserId: admin.id,
    }),
  );
  if (!res.ok) return { ok: false, error: res.error };
  await audit(admin, "referral.offered_backup", "referral", m.referral.id, { matchId: m.id });
  revalidatePath("/admin", "layout");
  return { ok: true, message: `Sent to ${res.practiceName}.` };
}

export async function deletePatientDataAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("referrals.manage");
  if (!admin) return DENIED;
  const referralId = id.safeParse(data.get("referralId"));
  if (!referralId.success) return { ok: false, error: "Request not found." };
  const db = await getDb();
  const r = await db.referral.findUnique({ where: { id: referralId.data }, select: { patientId: true } });
  if (!r?.patientId) return { ok: false, error: "There's no patient identity on this request." };
  await db.$transaction((tx) => erasePatient(tx, r.patientId!, { userId: admin.id, via: "admin" }));
  await audit(admin, "patient.deleted_on_request", "referral", referralId.data);
  revalidatePath("/admin", "layout");
  return { ok: true, message: "The patient's name and contact details were deleted." };
}

export async function purgeExpiredPatientsAction(): Promise<FormState> {
  const admin = await guard("referrals.manage");
  if (!admin) return DENIED;
  const db = await getDb();
  const due = await db.patient.findMany({ where: { deletedAt: null, dataRetentionUntil: { lt: new Date() } }, select: { id: true }, take: 500 });
  for (const p of due) await db.$transaction((tx) => erasePatient(tx, p.id, { userId: admin.id, via: "retention", notifyPractices: false }));
  await audit(admin, "patient.retention_purge", "patient", null, { count: due.length });
  revalidatePath("/admin", "layout");
  return { ok: true, message: due.length ? `Deleted identity details for ${due.length} patient${due.length === 1 ? "" : "s"}.` : "Nothing is past its retention date." };
}

// ───────────── Matching rules ─────────────

const matchingSchema = z
  .object({
    proximity: z.coerce.number().int().min(0).max(100),
    specialty: z.coerce.number().int().min(0).max(100),
    insurance: z.coerce.number().int().min(0).max(100),
    availability: z.coerce.number().int().min(0).max(100),
    network: z.coerce.number().int().min(0).max(100),
    maxDistanceMiles: z.coerce.number().min(1, "At least 1 mile.").max(100, "At most 100 miles."),
    offerExpiryHours: z.coerce.number().int().min(4, "At least 4 hours.").max(168, "At most 7 days (168 hours)."),
    maxPracticesPerReferral: z.coerce.number().int().min(1).max(3),
    defaultMonthlyCapacity: z.coerce.number().int().min(1).max(500),
    notes: z.string().trim().max(500).optional(),
  })
  .refine((v) => v.proximity + v.specialty + v.insurance + v.availability + v.network === 100, {
    path: ["weights"],
    message: "The five weights must add up to 100.",
  });

export async function saveMatchingAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("matching.manage");
  if (!admin) return DENIED;
  const parsed = matchingSchema.safeParse(formObject(data));
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const weights = { proximity: v.proximity, specialty: v.specialty, insurance: v.insurance, availability: v.availability, network: v.network };
  const db = await getDb();
  const latest = await db.matchingConfig.findFirst({ orderBy: { version: "desc" }, select: { version: true } });
  const version = (latest?.version ?? 0) + 1;
  await db.$transaction([
    db.matchingConfig.updateMany({ where: { isActive: true }, data: { isActive: false } }),
    db.matchingConfig.create({
      data: {
        version,
        isActive: true,
        weights,
        maxDistanceMiles: v.maxDistanceMiles,
        offerExpiryHours: v.offerExpiryHours,
        maxPracticesPerReferral: v.maxPracticesPerReferral,
        defaultMonthlyCapacity: v.defaultMonthlyCapacity,
        notes: v.notes || null,
        createdById: admin.id,
      },
    }),
  ]);
  await audit(admin, "matching.config_changed", "matching_config", String(version), { weights });
  revalidatePath("/admin", "layout");
  return { ok: true, message: `Saved as version ${version}. New requests use it right away.` };
}

export async function activateMatchingVersionAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("matching.manage");
  if (!admin) return DENIED;
  const version = z.coerce.number().int().min(1).safeParse(data.get("version"));
  if (!version.success) return { ok: false, error: "Version not found." };
  const db = await getDb();
  const row = await db.matchingConfig.findUnique({ where: { version: version.data } });
  if (!row) return { ok: false, error: "Version not found." };
  await db.$transaction([
    db.matchingConfig.updateMany({ where: { isActive: true }, data: { isActive: false } }),
    db.matchingConfig.update({ where: { version: version.data }, data: { isActive: true } }),
  ]);
  await audit(admin, "matching.version_activated", "matching_config", String(version.data));
  revalidatePath("/admin", "layout");
  return { ok: true, message: `Version ${version.data} is active again.` };
}

export async function toggleServiceAreaAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("matching.manage");
  if (!admin) return DENIED;
  const areaId = id.safeParse(data.get("areaId"));
  if (!areaId.success) return { ok: false, error: "Area not found." };
  const db = await getDb();
  const area = await db.serviceArea.findUnique({ where: { id: areaId.data } });
  if (!area) return { ok: false, error: "Area not found." };
  await db.serviceArea.update({ where: { id: area.id }, data: { isActive: !area.isActive } });
  await audit(admin, area.isActive ? "coverage.area_disabled" : "coverage.area_enabled", "service_area", area.id);
  revalidatePath("/admin", "layout");
  return { ok: true, message: `${area.name} is now ${area.isActive ? "off" : "on"}.` };
}

// ───────────── Plans ─────────────

export async function savePlanAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("billing.manage");
  if (!admin) return DENIED;
  const parsed = z
    .object({
      planId: id,
      name: z.string().trim().min(2, "Enter a name.").max(40),
      description: z.string().trim().max(200).optional(),
      price: z
        .string()
        .trim()
        .regex(/^(\d{1,5}(\.\d{2})?)?$/, "Enter a price like 199 or 199.00, or leave blank for custom pricing."),
      features: z.string().max(2000),
      isActive: z.literal("on").optional(),
      isPublic: z.literal("on").optional(),
    })
    .safeParse(formObject(data));
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const features = v.features
    .split("\n")
    .map((f) => f.trim())
    .filter(Boolean)
    .slice(0, 12);
  if (features.some((f) => /referral|patients? per|more patients|guarantee/i.test(f))) {
    return {
      ok: false,
      error: "Plan features can't promise referrals or patient volume.",
      fieldErrors: { features: "Remove features about referral or patient volume. Fees must not depend on referrals (NRS 631.3465)." },
    };
  }
  const cents = v.price ? Math.round(Number(v.price) * 100) : null;
  const db = await getDb();
  const prev = await db.subscriptionPlan.findUnique({ where: { id: v.planId } });
  if (!prev) return { ok: false, error: "Plan not found." };
  const priceChanged = prev.monthlyPriceCents !== cents;
  await db.subscriptionPlan.update({
    where: { id: prev.id },
    data: {
      name: v.name,
      description: v.description || null,
      monthlyPriceCents: cents,
      features,
      isActive: v.isActive === "on",
      isPublic: v.isPublic === "on",
      // A new price needs a new Stripe price; existing subscribers keep their current price.
      ...(priceChanged ? { stripePriceId: null } : {}),
    },
  });
  await audit(admin, "billing.plan_updated", "subscription_plan", prev.id, { priceCents: cents, priceChanged });
  revalidatePath("/admin", "layout");
  revalidatePath("/for-dentists"); // public pricing page is prerendered
  return {
    ok: true,
    message: priceChanged && prev.stripePriceId ? "Saved. The price changed, so connect it to Stripe again. Existing members keep their old price." : "Plan saved.",
  };
}

export async function syncPlanAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("billing.manage");
  if (!admin) return DENIED;
  const planId = id.safeParse(data.get("planId"));
  if (!planId.success) return { ok: false, error: "Plan not found." };
  try {
    const res = await syncPlanToStripe(planId.data);
    if (!res.ok) return { ok: false, error: res.error };
  } catch (e) {
    console.error("Stripe sync failed", e);
    return { ok: false, error: "Couldn't reach Stripe. Check the secret key and try again." };
  }
  await audit(admin, "billing.plan_synced_to_stripe", "subscription_plan", planId.data);
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Connected to Stripe. Practices can now choose this plan online." };
}

// ───────────── Admin team ─────────────

const roleEnum = z.enum(["OWNER", "OPERATIONS", "ANALYST"]);

export async function createAdminAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("team.manage");
  if (!admin) return DENIED;
  const parsed = z
    .object({
      email: z.string().trim().toLowerCase().email("Enter a valid email.").max(254),
      firstName: z.string().trim().min(1, "Enter a first name.").max(80),
      lastName: z.string().trim().min(1, "Enter a last name.").max(80),
      adminRole: roleEnum,
      password: passwordSchema,
    })
    .safeParse(formObject(data));
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const db = await getDb();
  if (await db.user.findUnique({ where: { email: v.email } })) {
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: { email: "There's already an account with this email." } };
  }
  const user = await db.user.create({
    data: {
      email: v.email,
      firstName: v.firstName,
      lastName: v.lastName,
      role: "ADMIN",
      adminRole: v.adminRole,
      credential: { create: { passwordHash: await hashPassword(v.password) } },
    },
  });
  await audit(admin, "team.admin_created", "user", user.id, { adminRole: v.adminRole });
  revalidatePath("/admin/team");
  return { ok: true, message: `Added ${v.email}. Share the temporary password privately.` };
}

export async function updateAdminAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("team.manage");
  if (!admin) return DENIED;
  const userId = id.safeParse(data.get("userId"));
  const role = roleEnum.safeParse(data.get("adminRole"));
  const active = data.get("active") === "on";
  if (!userId.success || !role.success) return { ok: false, error: "Choose a role." };
  if (userId.data === admin.id) return { ok: false, error: "You can't change your own role or access." };
  const db = await getDb();
  const target = await db.user.findFirst({ where: { id: userId.data, role: "ADMIN" } });
  if (!target) return { ok: false, error: "Admin not found." };
  if (target.adminRole === "OWNER" && (role.data !== "OWNER" || !active)) {
    const owners = await db.user.count({ where: { role: "ADMIN", adminRole: "OWNER", status: "ACTIVE" } });
    if (owners <= 1) return { ok: false, error: "There must always be at least one active owner." };
  }
  await db.user.update({ where: { id: target.id }, data: { adminRole: role.data, status: active ? "ACTIVE" : "DEACTIVATED" } });
  if (!active) await db.session.updateMany({ where: { userId: target.id, revokedAt: null }, data: { revokedAt: new Date() } });
  await audit(admin, "team.admin_updated", "user", target.id, { adminRole: role.data, active });
  revalidatePath("/admin/team");
  return { ok: true, message: "Saved." };
}

async function notifyPractice(dentistId: string, template: TemplateName, path: string) {
  const db = await getDb();
  const link = `${await siteOrigin()}${path}`;
  deliverSoon(await queueMessages(db, await practiceMessages(db, dentistId, template, { link })));
}

// ───────────── Privacy requests and contact messages ─────────────

const privacyUpdateSchema = z.object({
  requestId: z.string().min(1),
  status: z.enum(["RECEIVED", "VERIFYING", "COMPLETED", "DENIED"]),
  response: z.string().trim().max(2000).optional(),
});

export async function updatePrivacyRequestAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("support.manage");
  if (!admin) return DENIED;
  const parsed = privacyUpdateSchema.safeParse(formObject(data));
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  if ((v.status === "COMPLETED" || v.status === "DENIED") && !v.response) {
    return { ok: false, error: "Write what you did.", fieldErrors: { response: "Required when closing a request. If denied, include the reason and that they can appeal." } };
  }
  const db = await getDb();
  await db.privacyRequest.update({
    where: { id: v.requestId },
    data: {
      status: v.status,
      response: v.response || null,
      handledById: admin.id,
      completedAt: v.status === "COMPLETED" || v.status === "DENIED" ? new Date() : null,
    },
  });
  await audit(admin, "privacy.request_updated", "privacy_request", v.requestId, { status: v.status });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Saved." };
}

export async function markContactHandledAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("support.manage");
  if (!admin) return DENIED;
  const messageId = id.safeParse(data.get("messageId"));
  if (!messageId.success) return { ok: false, error: "Message not found." };
  const db = await getDb();
  await db.contactMessage.update({ where: { id: messageId.data }, data: { handledAt: new Date(), handledById: admin.id } });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Marked as handled." };
}

/** For a lost phone: clears another admin's two-step sign-in and signs them out everywhere. */
export async function resetTwoStepAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await guard("team.manage");
  if (!admin) return DENIED;
  const userId = id.safeParse(data.get("userId"));
  if (!userId.success || userId.data === admin.id) return { ok: false, error: "You can't reset your own two-step sign-in here." };
  const db = await getDb();
  await db.$transaction([
    db.userCredential.update({ where: { userId: userId.data }, data: { totpSecretEnc: null, totpPendingEnc: null, totpEnabledAt: null, totpLastStep: null } }),
    db.session.updateMany({ where: { userId: userId.data, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  await audit(admin, "auth.two_step_reset_by_owner", "user", userId.data);
  revalidatePath("/admin/team");
  return { ok: true, message: "Reset. They'll set it up again at their next sign-in." };
}
