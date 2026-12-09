"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/server/db";
import { createSession, endSession } from "@/server/auth/session";
import { DUMMY_HASH, PASSWORD_MAX, verifyPassword } from "@/server/auth/password";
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
  if (!rateLimit(`login:ip:${meta.ipHash}`, 20, 10 * 60_000).ok || !rateLimit(`login:email:${email}`, 10, 15 * 60_000).ok) {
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
  await createSession(user.id);
  await db.auditLog.create({
    data: { actorUserId: user.id, actorRole: user.role, action: "auth.login", entityType: "user", entityId: user.id, ipHash: meta.ipHash },
  });

  const next = String(data.get("next") ?? "");
  const safeNext = /^\/(dashboard|admin)(\/[\w\-/?=&]*)?$/.test(next) ? next : null;
  return { ok: true, redirectTo: safeNext ?? (user.role === "ADMIN" ? "/admin" : "/dashboard") };
}

export async function logoutAction() {
  await endSession();
  redirect("/login?signedOut=1");
}
