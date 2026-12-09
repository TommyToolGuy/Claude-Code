import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getDb } from "@/server/db";
import { requireUser, type SessionUser } from "./session";
import type { PracticeMemberRole } from "@/generated/prisma/client";

export type PracticeContext = {
  user: SessionUser;
  dentistId: string;
  memberRole: PracticeMemberRole;
  practiceName: string;
  slug: string;
};

/**
 * The practice the signed-in dentist user works for. Every dentist portal page
 * and action starts here, and every database query in the portal is filtered
 * by the dentistId it returns, so one practice can never see another's referrals.
 */
export const requirePractice = cache(async (): Promise<PracticeContext> => {
  const user = await requireUser(["DENTIST"]);
  const db = await getDb();
  const member = await db.practiceMember.findFirst({
    where: { userId: user.id, dentist: { status: { not: "ARCHIVED" } } },
    orderBy: { createdAt: "asc" },
    include: { dentist: { select: { id: true, practiceName: true, slug: true } } },
  });
  if (!member) redirect("/login?error=no-practice");
  return {
    user,
    dentistId: member.dentist.id,
    memberRole: member.role,
    practiceName: member.dentist.practiceName,
    slug: member.dentist.slug,
  };
});

/** Owners and managers can change the practice profile, locations and billing. Staff can handle referrals. */
export function canManagePractice(ctx: PracticeContext) {
  return ctx.memberRole === "OWNER" || ctx.memberRole === "MANAGER";
}

export async function requirePracticeManager() {
  const ctx = await requirePractice();
  if (!canManagePractice(ctx)) throw new Error("Only practice owners and managers can change this.");
  return ctx;
}
