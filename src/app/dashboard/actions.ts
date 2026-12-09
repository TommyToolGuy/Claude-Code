"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { phoneSchema } from "@/lib/intake";
import { geocodeAddress } from "@/lib/geocode";
import { getDb } from "@/server/db";
import { requirePractice, requirePracticeManager, type PracticeContext } from "@/server/auth/practice";
import { endOtherSessions } from "@/server/auth/session";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { getRequestMeta } from "@/server/request-meta";
import { rateLimit } from "@/server/rate-limit";
import { acceptReferral, declineReferral, updateReferralOutcome } from "@/server/portal/referrals";
import { getPracticeSummary } from "@/server/portal/practice";
import { createCheckout, createPortal } from "@/server/billing/stripe";
import { DAYS_ORDER, locationSchema, passwordSchema, profileSchema, providerSchema, triState } from "@/lib/dentist-forms";
import { DECLINE_REASONS } from "@/lib/referral-status";
import { formObject, invalid, type FormState } from "@/lib/form-state";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Dentist portal actions. Each one checks who is signed in and which practice
 * they belong to, and only touches that practice's records.
 */

const NOT_ALLOWED: FormState = { ok: false, error: "Only practice owners and managers can change this." };

async function manager(): Promise<PracticeContext | null> {
  try {
    return await requirePracticeManager();
  } catch {
    return null;
  }
}

async function audit(ctx: PracticeContext, action: string, metadata?: Prisma.InputJsonValue) {
  const db = await getDb();
  const meta = await getRequestMeta();
  await db.auditLog.create({
    data: { actorUserId: ctx.user.id, actorRole: ctx.user.role, action, entityType: "dentist", entityId: ctx.dentistId, ipHash: meta.ipHash, metadata },
  });
}

// ───────────── Referrals ─────────────

const matchId = z.string().regex(/^[a-z0-9]{20,40}$/);

export async function acceptReferralAction(_prev: FormState, data: FormData): Promise<FormState> {
  const ctx = await requirePractice();
  const id = matchId.safeParse(data.get("matchId"));
  if (!id.success) return { ok: false, error: "We couldn't find that request." };
  const res = await acceptReferral(ctx, id.data);
  revalidatePath("/dashboard", "layout");
  return res.ok ? { ok: true, message: "Accepted. The patient's contact details are below." } : { ok: false, error: res.error };
}

export async function declineReferralAction(_prev: FormState, data: FormData): Promise<FormState> {
  const ctx = await requirePractice();
  const id = matchId.safeParse(data.get("matchId"));
  const reason = z.enum(DECLINE_REASONS).safeParse(data.get("reason"));
  if (!id.success) return { ok: false, error: "We couldn't find that request." };
  if (!reason.success) return { ok: false, error: "Choose a reason.", fieldErrors: { reason: "Choose a reason." } };
  const res = await declineReferral(ctx, id.data, reason.data);
  revalidatePath("/dashboard", "layout");
  return res.ok ? { ok: true, message: "Declined. Thanks for letting us know quickly." } : { ok: false, error: res.error };
}

export async function updateOutcomeAction(_prev: FormState, data: FormData): Promise<FormState> {
  const ctx = await requirePractice();
  const id = matchId.safeParse(data.get("matchId"));
  const outcome = z.enum(["CONTACTED", "APPOINTMENT_SCHEDULED", "COMPLETED", "UNABLE_TO_REACH", "PATIENT_DECLINED"]).safeParse(data.get("outcome"));
  if (!id.success || !outcome.success) return { ok: false, error: "Choose a status." };
  const res = await updateReferralOutcome(ctx, id.data, outcome.data);
  revalidatePath("/dashboard", "layout");
  return res.ok ? { ok: true, message: "Status updated." } : { ok: false, error: res.error };
}

// ───────────── Practice profile ─────────────

export async function saveProfileAction(_prev: FormState, data: FormData): Promise<FormState> {
  const ctx = await manager();
  if (!ctx) return NOT_ALLOWED;
  const parsed = profileSchema.safeParse(formObject(data));
  if (!parsed.success) return invalid(parsed.error);
  const p = parsed.data;
  const db = await getDb();
  await db.dentist.update({
    where: { id: ctx.dentistId },
    data: {
      practiceName: p.practiceName,
      description: p.description,
      phone: p.phone,
      email: p.email,
      website: p.website,
      languages: p.languages,
      acceptsSelfPay: triState(p.acceptsSelfPay),
      offersMembershipPlan: triState(p.offersMembershipPlan),
      monthlyReferralCapacity: p.monthlyReferralCapacity,
    },
  });
  await audit(ctx, "practice.profile_updated");
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "Profile saved." };
}

/** Pause or resume new referral requests (only for live practices). */
export async function setPausedAction(_prev: FormState, data: FormData): Promise<FormState> {
  const ctx = await manager();
  if (!ctx) return NOT_ALLOWED;
  const pause = data.get("pause") === "1";
  const db = await getDb();
  const res = await db.dentist.updateMany({
    where: { id: ctx.dentistId, status: pause ? "ACTIVE" : "PAUSED" },
    data: { status: pause ? "PAUSED" : "ACTIVE" },
  });
  if (!res.count) return { ok: false, error: "Only live practices can pause or resume requests." };
  await audit(ctx, pause ? "practice.paused" : "practice.resumed");
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: pause ? "New requests are paused. Your profile stays visible." : "You're receiving new requests again." };
}

// ───────────── Offices ─────────────

function readHours(data: FormData) {
  const hours: Record<string, { open: string; close: string; closed: boolean }> = {};
  for (const day of DAYS_ORDER) {
    hours[day] = {
      open: String(data.get(`hours.${day}.open`) ?? ""),
      close: String(data.get(`hours.${day}.close`) ?? ""),
      closed: data.get(`hours.${day}.closed`) === "on",
    };
  }
  return hours;
}

export async function saveLocationAction(_prev: FormState, data: FormData): Promise<FormState> {
  const ctx = await manager();
  if (!ctx) return NOT_ALLOWED;
  const raw = formObject(data);
  const parsed = locationSchema.safeParse({ ...raw, hours: readHours(data) });
  if (!parsed.success) return invalid(parsed.error);
  const l = parsed.data;
  const id = typeof raw.id === "string" && raw.id ? raw.id : null;

  const db = await getDb();
  const zip = await db.zipCode.findUnique({ where: { zip: l.zip } });
  if (!zip) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: { zip: "We currently serve Nevada ZIP codes in the Las Vegas valley." } };

  const existing = id ? await db.dentistLocation.findFirst({ where: { id, dentistId: ctx.dentistId } }) : null;
  if (id && !existing) return { ok: false, error: "We couldn't find that office." };
  if (existing?.isActive && l.isActive !== "on") {
    const others = await db.dentistLocation.count({ where: { dentistId: ctx.dentistId, isActive: true, id: { not: existing.id } } });
    if (others === 0) return { ok: false, error: "Your practice needs at least one office shown to patients." };
  }

  const hours: Record<string, [string, string][]> = {};
  for (const day of DAYS_ORDER) {
    const h = l.hours[day];
    if (h && !h.closed) hours[day] = [[h.open, h.close]];
  }
  const anyOpen = Object.keys(hours).length > 0;
  const now = new Date();
  const addressChanged = !existing || existing.zip !== l.zip || existing.addressLine1 !== l.addressLine1;
  const geo = addressChanged
    ? await geocodeAddress({ addressLine1: l.addressLine1, city: l.city, state: "NV", zip: l.zip }, zip, process.env.GOOGLE_MAPS_API_KEY)
    : null;

  const values = {
    name: l.name,
    addressLine1: l.addressLine1,
    addressLine2: l.addressLine2,
    city: l.city,
    zip: l.zip,
    phone: l.phone,
    availability: l.availability,
    availabilityConfirmedAt: l.availability === "UNKNOWN" ? null : now,
    offersEmergencyVisits: triState(l.offersEmergencyVisits),
    hours: anyOpen ? hours : undefined,
    hoursConfirmedAt: anyOpen ? now : null,
    isActive: existing ? l.isActive === "on" : true,
    ...(addressChanged ? { latitude: geo!.latitude, longitude: geo!.longitude, geocodeSource: geo!.source } : {}),
  };

  await db.$transaction(async (tx) => {
    const saved = existing
      ? await tx.dentistLocation.update({ where: { id: existing.id }, data: values })
      : await tx.dentistLocation.create({
          data: { ...values, dentistId: ctx.dentistId, latitude: geo!.latitude, longitude: geo!.longitude, geocodeSource: geo!.source, state: "NV" },
        });
    const count = await tx.dentistLocation.count({ where: { dentistId: ctx.dentistId, isPrimary: true, isActive: true, id: { not: saved.id } } });
    if (l.isPrimary === "on" || count === 0) {
      await tx.dentistLocation.updateMany({ where: { dentistId: ctx.dentistId, id: { not: saved.id } }, data: { isPrimary: false } });
      await tx.dentistLocation.update({ where: { id: saved.id }, data: { isPrimary: true, isActive: true } });
    }
  });
  await audit(ctx, existing ? "location.updated" : "location.created");
  revalidatePath("/dashboard", "layout");
  return existing ? { ok: true, message: "Office saved." } : { ok: true, redirectTo: "/dashboard/locations?saved=1" };
}

// ───────────── Services & insurance ─────────────

export async function saveServicesAction(_prev: FormState, data: FormData): Promise<FormState> {
  const ctx = await manager();
  if (!ctx) return NOT_ALLOWED;
  const ids = z.array(z.string().regex(/^[a-z0-9]{20,40}$/)).safeParse(data.getAll("services"));
  if (!ids.success || ids.data.length === 0) return { ok: false, error: "Choose at least one service.", fieldErrors: { services: "Choose at least one service." } };
  const db = await getDb();
  const valid = await db.service.findMany({ where: { id: { in: ids.data }, isActive: true }, select: { id: true } });
  await db.$transaction([
    db.dentistService.deleteMany({ where: { dentistId: ctx.dentistId, serviceId: { notIn: valid.map((v) => v.id) } } }),
    ...valid.map((v) =>
      db.dentistService.upsert({
        where: { dentistId_serviceId: { dentistId: ctx.dentistId, serviceId: v.id } },
        update: { confirmedAt: new Date() },
        create: { dentistId: ctx.dentistId, serviceId: v.id, confirmedAt: new Date() },
      }),
    ),
  ]);
  await audit(ctx, "practice.services_updated", { count: valid.length });
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "Services saved." };
}

export async function saveInsuranceAction(_prev: FormState, data: FormData): Promise<FormState> {
  const ctx = await manager();
  if (!ctx) return NOT_ALLOWED;
  const db = await getDb();
  const plans = await db.insurancePlan.findMany({ where: { isActive: true }, select: { id: true } });
  const existing = new Map((await db.dentistInsurance.findMany({ where: { dentistId: ctx.dentistId } })).map((e) => [e.insurancePlanId, e]));
  const ops: Prisma.PrismaPromise<unknown>[] = [];
  for (const p of plans) {
    const v = String(data.get(`plan.${p.id}`) ?? "NONE");
    const prev = existing.get(p.id);
    if (v === "NONE") {
      if (prev) ops.push(db.dentistInsurance.delete({ where: { id: prev.id } }));
    } else if (v === "IN_NETWORK" || v === "OUT_OF_NETWORK_ACCEPTED") {
      if (!prev) ops.push(db.dentistInsurance.create({ data: { dentistId: ctx.dentistId, insurancePlanId: p.id, participation: v, confirmedAt: new Date() } }));
      else if (prev.participation !== v) {
        // A change by the practice is practice-provided again until we re-confirm it.
        ops.push(db.dentistInsurance.update({ where: { id: prev.id }, data: { participation: v, verificationStatus: "UNVERIFIED", confirmedAt: new Date() } }));
      }
    }
  }
  await db.$transaction(ops);
  await audit(ctx, "practice.insurance_updated", { changes: ops.length });
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: ops.length ? "Insurance saved." : "No changes to save." };
}

// ───────────── Dentists (providers) ─────────────

export async function saveProviderAction(_prev: FormState, data: FormData): Promise<FormState> {
  const ctx = await manager();
  if (!ctx) return NOT_ALLOWED;
  const raw = formObject(data);
  const parsed = providerSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const p = parsed.data;
  const id = typeof raw.id === "string" && raw.id ? raw.id : null;
  const db = await getDb();
  if (id) {
    const prev = await db.practiceProvider.findFirst({ where: { id, dentistId: ctx.dentistId } });
    if (!prev) return { ok: false, error: "We couldn't find that dentist." };
    const licenseChanged = prev.licenseNumber !== p.licenseNumber || prev.fullName !== p.fullName;
    await db.practiceProvider.update({
      where: { id },
      data: {
        ...p,
        // A new name or license number must be checked again.
        ...(licenseChanged ? { verificationStatus: "UNVERIFIED", verifiedAt: null, verificationSource: null } : {}),
      },
    });
    await audit(ctx, "provider.updated", { providerId: id, licenseChanged });
  } else {
    const created = await db.practiceProvider.create({ data: { ...p, dentistId: ctx.dentistId, licenseState: "NV" } });
    await audit(ctx, "provider.created", { providerId: created.id });
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "Dentist saved.", redirectTo: id ? undefined : "/dashboard/dentists?saved=1" };
}

export async function removeProviderAction(_prev: FormState, data: FormData): Promise<FormState> {
  const ctx = await manager();
  if (!ctx) return NOT_ALLOWED;
  const id = String(data.get("id") ?? "");
  const db = await getDb();
  const count = await db.practiceProvider.count({ where: { dentistId: ctx.dentistId } });
  if (count <= 1) return { ok: false, error: "A practice needs at least one dentist listed." };
  const res = await db.practiceProvider.deleteMany({ where: { id, dentistId: ctx.dentistId } });
  if (!res.count) return { ok: false, error: "We couldn't find that dentist." };
  await audit(ctx, "provider.removed", { providerId: id });
  revalidatePath("/dashboard", "layout");
  return { ok: true, redirectTo: "/dashboard/dentists?removed=1" };
}

// ───────────── Verification ─────────────

export async function submitForReviewAction(): Promise<FormState> {
  const ctx = await manager();
  if (!ctx) return NOT_ALLOWED;
  const summary = await getPracticeSummary(ctx);
  if (!summary.readyForReview) return { ok: false, error: "Finish the checklist first. Each item links to the page where you can complete it." };
  if (summary.verificationStatus === "PENDING") return { ok: true, message: "Already submitted. We'll be in touch." };
  if (summary.verificationStatus === "VERIFIED") return { ok: true, message: "Your practice is already verified." };
  const db = await getDb();
  await db.dentist.update({
    where: { id: ctx.dentistId },
    data: {
      verificationStatus: "PENDING",
      verificationSubmittedAt: new Date(),
      reviewMessage: null,
      ...(summary.status === "DRAFT" ? { status: "PENDING_REVIEW" } : {}),
    },
  });
  await audit(ctx, "practice.submitted_for_review");
  // Phase 6: notify the admin team by email.
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "Submitted. We usually review new practices within 2 business days." };
}

// ───────────── Account ─────────────

export async function saveAccountAction(_prev: FormState, data: FormData): Promise<FormState> {
  const ctx = await requirePractice();
  const parsed = z
    .object({ firstName: z.string().trim().min(1, "Enter your first name.").max(80), lastName: z.string().trim().min(1, "Enter your last name.").max(80) })
    .safeParse(formObject(data));
  if (!parsed.success) return invalid(parsed.error);
  const db = await getDb();
  await db.user.update({ where: { id: ctx.user.id }, data: parsed.data });
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "Saved." };
}

export async function saveAlertPhoneAction(_prev: FormState, data: FormData): Promise<FormState> {
  const ctx = await requirePracticeManager();
  const parsed = z.object({ alertPhone: phoneSchema }).safeParse(formObject(data));
  if (!parsed.success) return invalid(parsed.error);
  const db = await getDb();
  await db.dentist.update({ where: { id: ctx.dentistId }, data: { alertPhone: parsed.data.alertPhone || null } });
  await db.auditLog.create({ data: { actorUserId: ctx.user.id, actorRole: "DENTIST", action: "practice.alert_phone_updated", entityType: "dentist", entityId: ctx.dentistId } });
  revalidatePath("/dashboard/settings");
  return { ok: true, message: parsed.data.alertPhone ? "Saved. New-request alerts will be texted to this number." : "Text alerts are off." };
}

export async function changePasswordAction(_prev: FormState, data: FormData): Promise<FormState> {
  const ctx = await requirePractice();
  const meta = await getRequestMeta();
  if (!(await rateLimit(`pw:${ctx.user.id}`, 5, 15 * 60_000)).ok) return { ok: false, error: "Too many attempts. Please wait a few minutes." };
  const parsed = z
    .object({ current: z.string().min(1, "Enter your current password.").max(128), password: passwordSchema, confirm: z.string() })
    .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "The passwords don't match." })
    .safeParse(formObject(data));
  if (!parsed.success) return invalid(parsed.error);
  const db = await getDb();
  const cred = await db.userCredential.findUnique({ where: { userId: ctx.user.id } });
  if (!cred || !(await verifyPassword(parsed.data.current, cred.passwordHash))) {
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: { current: "That isn't your current password." } };
  }
  await db.userCredential.update({ where: { userId: ctx.user.id }, data: { passwordHash: await hashPassword(parsed.data.password), passwordUpdatedAt: new Date() } });
  await endOtherSessions(ctx.user.id, ctx.user.sessionId);
  await db.auditLog.create({
    data: { actorUserId: ctx.user.id, actorRole: ctx.user.role, action: "auth.password_changed", entityType: "user", entityId: ctx.user.id, ipHash: meta.ipHash },
  });
  return { ok: true, message: "Password changed. You've been signed out on other devices." };
}

export async function signOutEverywhereAction(): Promise<FormState> {
  const ctx = await requirePractice();
  await endOtherSessions(ctx.user.id, ctx.user.sessionId);
  return { ok: true, message: "Signed out on all other devices." };
}

// ───────────── Membership billing (Stripe) ─────────────

export async function startCheckoutAction(_prev: FormState, data: FormData): Promise<FormState> {
  const ctx = await manager();
  if (!ctx) return NOT_ALLOWED;
  const plan = z.string().regex(/^[a-z0-9-]{1,40}$/).safeParse(data.get("plan"));
  if (!plan.success) return { ok: false, error: "Choose a plan." };
  try {
    const res = await createCheckout(ctx.dentistId, plan.data);
    if (!res.ok) return { ok: false, error: res.error };
    await audit(ctx, "billing.checkout_started", { plan: plan.data });
    return { ok: true, redirectTo: res.url };
  } catch (e) {
    console.error("checkout failed", e);
    return { ok: false, error: "We couldn't reach the payment service. Please try again in a minute." };
  }
}

export async function openBillingPortalAction(): Promise<FormState> {
  const ctx = await manager();
  if (!ctx) return NOT_ALLOWED;
  try {
    const res = await createPortal(ctx.dentistId);
    return res.ok ? { ok: true, redirectTo: res.url } : { ok: false, error: res.error };
  } catch (e) {
    console.error("billing portal failed", e);
    return { ok: false, error: "We couldn't reach the payment service. Please try again in a minute." };
  }
}
