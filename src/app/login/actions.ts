"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/server/db";
import { createSession, endSession, getPendingTwoStep } from "@/server/auth/session";
import { decryptText } from "@/server/crypto";
import { deliverSoon, queueMessages } from "@/server/notify";
import { siteOrigin } from "@/server/site";
import { verifyTotp } from "@/lib/totp";
import { passwordSchema } from "@/lib/dentist-forms";
import { invalid } from "@/lib/form-state";
import { DUMMY_HASH, PASSWORD_MAX, hashPassword, randomToken, sha256, verifyPassword } from "@/server/auth/password";
import { rateLimit } from "@/server/rate-limit";
import { getRequestMeta } from "@/server/request-meta";
import type { FormState } from "@/lib/form-state";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter the email you signed up with.").max(254),
  password: z.string().min(1, "Enter your password.").max(PASSWORD_MAX),
});

const GENERIC = "That email and password don't match. Please try again.";
const LOCK_AFTER = 5;
const LOCK_MINUTES = 15;

export async function loginAction(_prev: FormState, data: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({ email: data.get("email"), password: data.get("password") });
  if (!parsed.success) return { ok: false, error: "Enter your email and password." };
  const { email, password } = parsed.data;

  const meta = await getRequestMeta();
  if (!(await rateLimit(`login:ip:${meta.ipHash}`, 20, 10 * 60_000)).ok || !(await rateLimit(`login:email:${await sha256(email)}`, 10, 15 * 60_000)).ok) {
    return { ok: false, error: "Too many sign-in attempts. Please wait a few minutes and try again." };
  }

  const db = await getDb();
  const user = await db.user.findUnique({ where: { email }, include: { credential: true } });
  const cred = user?.credential;

  if (cred?.lockedUntil && cred.lockedUntil > new Date()) {
    return { ok: false, error: `This account is temporarily locked after several wrong passwords. Try again in ${LOCK_MINUTES} minutes.` };
  }

  // Always run a hash check so a wrong email and a wrong password take the same time.
  const valid = await verifyPassword(password, cred?.passwordHash ?? DUMMY_HASH);

  if (!user || !cred || !valid) {
    if (user && cred) {
      const failed = cred.failedLoginCount + 1;
      await db.userCredential.update({
        where: { userId: user.id },
        data:
          failed >= LOCK_AFTER
            ? { failedLoginCount: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) }
            : { failedLoginCount: failed },
      });
      await db.auditLog.create({
        data: { actorUserId: user.id, actorRole: user.role, action: "auth.login_failed", entityType: "user", entityId: user.id, ipHash: meta.ipHash },
      });
    }
    return { ok: false, error: GENERIC };
  }

  if (user.status !== "ACTIVE") {
    return { ok: false, error: "This account isn't active. Please contact us for help." };
  }

  await db.userCredential.update({ where: { userId: user.id }, data: { failedLoginCount: 0, lockedUntil: null } });
  const next = safeNext(String(data.get("next") ?? ""));

  if (cred.totpEnabledAt) {
    // Password was right; the session only becomes usable after the two-step code.
    await createSession(user.id, { twoStepPending: true });
    await db.auditLog.create({
      data: { actorUserId: user.id, actorRole: user.role, action: "auth.password_ok_two_step_pending", entityType: "user", entityId: user.id, ipHash: meta.ipHash },
    });
    return { ok: true, redirectTo: `/login/verify${next ? `?next=${encodeURIComponent(next)}` : ""}` };
  }

  await createSession(user.id);
  await db.auditLog.create({
    data: { actorUserId: user.id, actorRole: user.role, action: "auth.login", entityType: "user", entityId: user.id, ipHash: meta.ipHash },
  });
  return { ok: true, redirectTo: next ?? (user.role === "ADMIN" ? "/admin" : "/dashboard") };
}

export async function logoutAction() {
  await endSession();
  redirect("/login?signedOut=1");
}

function safeNext(next: string) {
  return /^\/(dashboard|admin|account)(\/[\w\-/?=&]*)?$/.test(next) ? next : null;
}

const MAX_CODE_TRIES = 5;

export async function verifyTwoStepAction(_prev: FormState, data: FormData): Promise<FormState> {
  const pending = await getPendingTwoStep();
  if (!pending) return { ok: false, error: "Your sign-in expired. Please sign in again.", redirectTo: "/login" };
  const meta = await getRequestMeta();
  if (!(await rateLimit(`2fa:${pending.userId}`, 10, 10 * 60_000)).ok) return { ok: false, error: "Too many tries. Please wait a few minutes." };
  const db = await getDb();
  const cred = await db.userCredential.findUnique({ where: { userId: pending.userId } });
  if (!cred?.totpSecretEnc) return { ok: false, error: "Two-step sign-in isn't set up for this account.", redirectTo: "/login" };
  const step = await verifyTotp(await decryptText(cred.totpSecretEnc), String(data.get("code") ?? ""), Date.now(), cred.totpLastStep);
  if (step === null) {
    const failures = pending.failures + 1;
    await db.session.update({ where: { id: pending.sessionId }, data: { mfaFailures: failures, ...(failures >= MAX_CODE_TRIES ? { revokedAt: new Date() } : {}) } });
    await db.auditLog.create({ data: { actorUserId: pending.userId, actorRole: pending.role, action: "auth.two_step_failed", entityType: "user", entityId: pending.userId, ipHash: meta.ipHash } });
    if (failures >= MAX_CODE_TRIES) return { ok: false, error: "Too many wrong codes. Please sign in again.", redirectTo: "/login" };
    return { ok: false, error: "That code didn't work. Check your authenticator app and try again.", fieldErrors: { code: "Enter the current 6-digit code." } };
  }
  // Each code works only once.
  const res = await db.userCredential.updateMany({ where: { userId: pending.userId, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] }, data: { totpLastStep: step } });
  if (!res.count) return { ok: false, error: "That code was already used. Wait for the next one." };
  await db.session.update({ where: { id: pending.sessionId }, data: { mfaVerifiedAt: new Date(), mfaFailures: 0 } });
  await db.auditLog.create({ data: { actorUserId: pending.userId, actorRole: pending.role, action: "auth.login", entityType: "user", entityId: pending.userId, ipHash: meta.ipHash, metadata: { twoStep: true } } });
  const next = safeNext(String(data.get("next") ?? ""));
  return { ok: true, redirectTo: next ?? (pending.role === "ADMIN" ? "/admin" : "/dashboard") };
}

export async function cancelTwoStepAction() {
  await endSession();
  redirect("/login");
}

// ───────────── Password reset ─────────────

const RESET_MINUTES = 60;
const SAME_ANSWER = "If an account uses that email, we've sent a link to reset the password. It expires in 60 minutes.";

export async function requestPasswordResetAction(_prev: FormState, data: FormData): Promise<FormState> {
  const email = z.string().trim().toLowerCase().email().max(254).safeParse(data.get("email"));
  if (!email.success) return { ok: false, error: "Enter the email you sign in with.", fieldErrors: { email: "Enter a valid email address." } };
  const meta = await getRequestMeta();
  if (!(await rateLimit(`reset:ip:${meta.ipHash}`, 5, 60 * 60_000)).ok || !(await rateLimit(`reset:email:${await sha256(email.data)}`, 3, 60 * 60_000)).ok) {
    return { ok: true, message: SAME_ANSWER };
  }
  const db = await getDb();
  const user = await db.user.findUnique({ where: { email: email.data }, select: { id: true, status: true, role: true } });
  // Same answer whether or not the account exists, so the form can't be used to find accounts.
  if (!user || user.status !== "ACTIVE") return { ok: true, message: SAME_ANSWER };
  const token = randomToken();
  const origin = await siteOrigin();
  const ids = await db.$transaction(async (tx) => {
    await tx.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } });
    await tx.passwordResetToken.create({ data: { userId: user.id, tokenHash: await sha256(token), expiresAt: new Date(Date.now() + RESET_MINUTES * 60_000) } });
    await tx.auditLog.create({ data: { actorUserId: user.id, actorRole: user.role, action: "auth.password_reset_requested", entityType: "user", entityId: user.id, ipHash: meta.ipHash } });
    return queueMessages(tx, [
      { channel: "EMAIL", template: "auth_password_reset", to: email.data, vars: { link: `${origin}/login/reset?token=${token}`, minutes: RESET_MINUTES }, userId: user.id },
    ]);
  });
  deliverSoon(ids);
  return { ok: true, message: SAME_ANSWER };
}

const resetSchema = z
  .object({ token: z.string().min(20).max(100), password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "The passwords don't match.", path: ["confirm"] });

export async function resetPasswordAction(_prev: FormState, data: FormData): Promise<FormState> {
  const parsed = resetSchema.safeParse({ token: data.get("token"), password: data.get("password"), confirm: data.get("confirm") });
  if (!parsed.success) return invalid(parsed.error);
  const meta = await getRequestMeta();
  if (!(await rateLimit(`reset-use:${meta.ipHash}`, 10, 60 * 60_000)).ok) return { ok: false, error: "Too many tries. Please wait an hour." };
  const db = await getDb();
  const row = await db.passwordResetToken.findUnique({ where: { tokenHash: await sha256(parsed.data.token) }, include: { user: { select: { id: true, email: true, role: true } } } });
  if (!row || row.usedAt || row.expiresAt < new Date()) return { ok: false, error: "This reset link has expired or was already used. Please ask for a new one." };
  const passwordHash = await hashPassword(parsed.data.password);
  const ids = await db.$transaction(async (tx) => {
    const used = await tx.passwordResetToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
    if (!used.count) return null;
    await tx.userCredential.update({ where: { userId: row.userId }, data: { passwordHash, passwordUpdatedAt: new Date(), failedLoginCount: 0, lockedUntil: null } });
    await tx.session.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.auditLog.create({ data: { actorUserId: row.userId, actorRole: row.user.role, action: "auth.password_reset", entityType: "user", entityId: row.userId, ipHash: meta.ipHash } });
    return queueMessages(tx, [{ channel: "EMAIL", template: "auth_password_changed", to: row.user.email, vars: {}, userId: row.userId }]);
  });
  if (!ids) return { ok: false, error: "This reset link was already used." };
  deliverSoon(ids);
  return { ok: true, redirectTo: "/login?reset=1" };
}
