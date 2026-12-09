import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/server/db";
import { getRequestMeta } from "@/server/request-meta";
import { randomToken, sha256 } from "./password";
import type { AdminRole, UserRole } from "@/generated/prisma/client";
import { can, type Permission } from "@/lib/permissions";

/**
 * Sign-in sessions.
 *
 * The browser holds a random token in an HttpOnly cookie (JavaScript on the page
 * can't read it). The database stores only a SHA-256 hash of that token, so a
 * database leak doesn't let anyone sign in. Sessions end after 7 days, or after
 * 12 hours without activity, or when the user signs out.
 */
const COOKIE = process.env.NODE_ENV === "production" ? "__Host-s702_session" : "s702_session";
const ABSOLUTE_MS = 7 * 24 * 3_600_000;
const IDLE_MS = 12 * 3_600_000;
const TOUCH_EVERY_MS = 10 * 60_000;

export type SessionUser = {
  id: string;
  email: string;
  role: UserRole;
  adminRole: AdminRole | null;
  firstName: string | null;
  lastName: string | null;
  sessionId: string;
};

export async function createSession(userId: string) {
  const db = await getDb();
  const token = randomToken();
  const meta = await getRequestMeta();
  const expiresAt = new Date(Date.now() + ABSOLUTE_MS);
  await db.session.create({
    data: { userId, tokenHash: await sha256(token), expiresAt, ipHash: meta.ipHash, userAgent: meta.userAgent },
  });
  await db.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** The signed-in user for this request, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const db = await getDb();
  const session = await db.session.findUnique({
    where: { tokenHash: await sha256(token) },
    include: { user: { select: { id: true, email: true, role: true, adminRole: true, status: true, firstName: true, lastName: true } } },
  });
  const now = Date.now();
  if (
    !session ||
    session.revokedAt ||
    session.expiresAt.getTime() <= now ||
    now - session.lastSeenAt.getTime() > IDLE_MS ||
    session.user.status !== "ACTIVE"
  ) {
    return null;
  }
  if (now - session.lastSeenAt.getTime() > TOUCH_EVERY_MS) {
    await db.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date(now) } });
  }
  const { id, email, role, adminRole, firstName, lastName } = session.user;
  return { id, email, role, adminRole: role === "ADMIN" ? (adminRole ?? "ANALYST") : null, firstName, lastName, sessionId: session.id };
});

/** Ends the current session (sign out). Call from a server action. */
export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.session.updateMany({ where: { tokenHash: await sha256(token), revokedAt: null }, data: { revokedAt: new Date() } });
  }
  jar.delete(COOKIE);
}

/** Signs the user out on every device except (optionally) the current one. */
export async function endOtherSessions(userId: string, keepSessionId?: string) {
  const db = await getDb();
  await db.session.updateMany({
    where: { userId, revokedAt: null, ...(keepSessionId ? { id: { not: keepSessionId } } : {}) },
    data: { revokedAt: new Date() },
  });
}

/** Use at the top of any protected page or action. Sends visitors to the login page. */
export async function requireUser(roles?: UserRole[]) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (roles && !roles.includes(user.role)) redirect("/login?error=forbidden");
  return user;
}

/** For admin pages and actions: signed in as an admin with this permission, or sent away. */
export async function requireAdmin(permission: Permission) {
  const user = await requireUser(["ADMIN"]);
  if (!can(user.adminRole, permission)) redirect("/admin?denied=1");
  return user;
}

/** Same check for server actions that return an error instead of redirecting. */
export async function adminCan(permission: Permission) {
  const user = await getCurrentUser();
  return user && user.role === "ADMIN" && can(user.adminRole, permission) ? user : null;
}
