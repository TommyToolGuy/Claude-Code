"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/server/db";
import { requireUser } from "@/server/auth/session";
import { getRequestMeta } from "@/server/request-meta";
import type { FormState } from "@/lib/form-state";

const LICENSE_SOURCE = "Nevada State Board of Dental Examiners license lookup";

const id = z.string().regex(/^[a-z0-9]{20,40}$/);

/**
 * Approve a practice after checking each dentist's license by hand on the
 * Nevada board's website. Every provider must be confirmed individually.
 */
export async function approvePracticeAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await requireUser(["ADMIN"]);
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
  const meta = await getRequestMeta();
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
    db.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorRole: "ADMIN",
        action: "practice.verified",
        entityType: "dentist",
        entityId: practice.id,
        ipHash: meta.ipHash,
        metadata: { providersVerified: updates.length, source: LICENSE_SOURCE },
      },
    }),
  ]);
  revalidatePath("/admin", "layout");
  return { ok: true, redirectTo: "/admin/verifications?approved=1" };
}

export async function rejectPracticeAction(_prev: FormState, data: FormData): Promise<FormState> {
  const admin = await requireUser(["ADMIN"]);
  const dentistId = id.safeParse(data.get("dentistId"));
  if (!dentistId.success) return { ok: false, error: "Practice not found." };
  const message = String(data.get("message") ?? "").trim().slice(0, 1000);
  if (message.length < 10) return { ok: false, error: "Tell the practice what to fix.", fieldErrors: { message: "Write a short message the practice will see." } };

  const db = await getDb();
  const meta = await getRequestMeta();
  const res = await db.dentist.updateMany({
    where: { id: dentistId.data, verificationStatus: "PENDING" },
    data: { verificationStatus: "REJECTED", reviewMessage: message },
  });
  if (!res.count) return { ok: false, error: "Only practices waiting for review can be sent back." };
  await db.auditLog.create({
    data: { actorUserId: admin.id, actorRole: "ADMIN", action: "practice.verification_rejected", entityType: "dentist", entityId: dentistId.data, ipHash: meta.ipHash },
  });
  revalidatePath("/admin", "layout");
  return { ok: true, redirectTo: "/admin/verifications?returned=1" };
}
