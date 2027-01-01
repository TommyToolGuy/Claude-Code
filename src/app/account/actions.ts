"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/server/db";
import { adminTwoStepRequired, endOtherSessions, requireUser } from "@/server/auth/session";
import { verifyPassword } from "@/server/auth/password";
import { decryptText, encryptText } from "@/server/crypto";
import { deliverSoon, queueMessages } from "@/server/notify";
import { rateLimit } from "@/server/rate-limit";
import { getRequestMeta } from "@/server/request-meta";
import { newTotpSecret, verifyTotp } from "@/lib/totp";
import type { FormState } from "@/lib/form-state";

async function audit(userId: string, role: string, action: string) {
  const db = await getDb();
  const meta = await getRequestMeta();
  await db.auditLog.create({ data: { actorUserId: userId, actorRole: role as "ADMIN" | "DENTIST", action, entityType: "user", entityId: userId, ipHash: meta.ipHash } });
}

export async function startTwoStepSetupAction(): Promise<FormState> {
  const user = await requireUser();
  const db = await getDb();
  // Keep a setup that's already started: a second click (or a slow page) must not
  // swap the key after the QR code has been scanned, or every code would fail.
  await db.userCredential.updateMany({ where: { userId: user.id, totpPendingEnc: null, totpEnabledAt: null }, data: { totpPendingEnc: await encryptText(newTotpSecret()) } });
  revalidatePath("/account/security");
  return { ok: true };
}

export async function confirmTwoStepAction(_prev: FormState, data: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!(await rateLimit(`2fa-setup:${user.id}`, 10, 10 * 60_000)).ok) return { ok: false, error: "Too many tries. Please wait a few minutes." };
  const db = await getDb();
  const cred = await db.userCredential.findUnique({ where: { userId: user.id } });
  if (!cred?.totpPendingEnc) return { ok: false, error: "Start the setup again." };
  const step = await verifyTotp(await decryptText(cred.totpPendingEnc), String(data.get("code") ?? ""), Date.now(), null);
  if (step === null) return { ok: false, error: "That code didn't match.", fieldErrors: { code: "Enter the 6-digit code your app shows now. Check that your phone's clock is set automatically." } };
  await db.userCredential.update({
    where: { userId: user.id },
    data: { totpSecretEnc: cred.totpPendingEnc, totpPendingEnc: null, totpEnabledAt: new Date(), totpLastStep: step },
  });
  await db.session.update({ where: { id: user.sessionId }, data: { mfaVerifiedAt: new Date() } });
  await endOtherSessions(user.id, user.sessionId);
  deliverSoon(await queueMessages(db, [{ channel: "EMAIL", template: "auth_two_step_changed", to: user.email, vars: { enabled: true }, userId: user.id }]));
  await audit(user.id, user.role, "auth.two_step_enabled");
  revalidatePath("/account/security");
  // Staff continue straight to the admin area.
  if (user.role === "ADMIN") redirect("/admin");
  return { ok: true, message: "Two-step sign-in is on. Other devices were signed out." };
}

export async function disableTwoStepAction(_prev: FormState, data: FormData): Promise<FormState> {
  const user = await requireUser();
  if (user.role === "ADMIN" && adminTwoStepRequired()) return { ok: false, error: "Two-step sign-in is required for Smile702 staff." };
  if (!(await rateLimit(`2fa-off:${user.id}`, 5, 15 * 60_000)).ok) return { ok: false, error: "Too many tries. Please wait a few minutes." };
  const db = await getDb();
  const cred = await db.userCredential.findUnique({ where: { userId: user.id } });
  if (!cred?.totpSecretEnc) return { ok: false, error: "Two-step sign-in isn't on." };
  const pwOk = await verifyPassword(String(data.get("password") ?? ""), cred.passwordHash);
  const step = await verifyTotp(await decryptText(cred.totpSecretEnc), String(data.get("code") ?? ""), Date.now(), cred.totpLastStep);
  if (!pwOk || step === null) return { ok: false, error: "Your password or code wasn't right." };
  await db.userCredential.update({ where: { userId: user.id }, data: { totpSecretEnc: null, totpPendingEnc: null, totpEnabledAt: null, totpLastStep: null } });
  deliverSoon(await queueMessages(db, [{ channel: "EMAIL", template: "auth_two_step_changed", to: user.email, vars: { enabled: false }, userId: user.id }]));
  await audit(user.id, user.role, "auth.two_step_disabled");
  revalidatePath("/account/security");
  return { ok: true, message: "Two-step sign-in is off." };
}

export async function signOutOtherDevicesAction(): Promise<FormState> {
  const user = await requireUser();
  await endOtherSessions(user.id, user.sessionId);
  await audit(user.id, user.role, "auth.signed_out_other_devices");
  return { ok: true, message: "Signed out on all other devices." };
}
