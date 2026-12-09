import "server-only";
import { getDb } from "@/server/db";
import { sha256 } from "@/server/auth/password";
import { rateLimit } from "@/server/rate-limit";
import { getRequestMeta } from "@/server/request-meta";

/**
 * Private patient links (/request/<token>). The token is 32 random bytes; only
 * its SHA-256 hash is stored. Links expire after 60 days and stop working as
 * soon as the patient deletes their information.
 */
export async function resolvePatientToken(token: string) {
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;
  const meta = await getRequestMeta();
  // Slows down anyone guessing links.
  if (!(await rateLimit(`plink:${meta.ipHash}`, 60, 10 * 60_000)).ok) return null;
  const db = await getDb();
  const row = await db.patientAccessToken.findUnique({ where: { tokenHash: await sha256(token) }, select: { id: true, referralId: true, expiresAt: true, lastUsedAt: true } });
  if (!row || row.expiresAt < new Date()) return null;
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60_000) {
    await db.patientAccessToken.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
  }
  return { referralId: row.referralId, meta };
}

const practiceSelect = {
  practiceName: true,
  slug: true,
  phone: true,
  isSampleData: true,
  verificationStatus: true,
} as const;

const locationSelect = { name: true, addressLine1: true, addressLine2: true, city: true, state: true, zip: true, phone: true } as const;

export async function getPatientRequest(referralId: string) {
  const db = await getDb();
  const r = await db.referral.findUnique({
    where: { id: referralId },
    select: {
      id: true,
      reference: true,
      status: true,
      mode: true,
      urgency: true,
      createdAt: true,
      service: { select: { name: true } },
      patient: { select: { firstName: true, deletedAt: true, email: true, phone: true } },
      matches: {
        orderBy: { rank: "asc" },
        select: {
          id: true,
          status: true,
          offeredAt: true,
          respondedAt: true,
          expiresAt: true,
          distanceMiles: true,
          dentist: { select: practiceSelect },
          location: { select: locationSelect },
        },
      },
      consentRecords: {
        where: { type: { in: ["SHARE_WITH_PRACTICE", "SHARE_WITH_MULTIPLE_PRACTICES"] } },
        orderBy: { grantedAt: "asc" },
        select: { grantedAt: true, revokedAt: true, dentist: { select: { practiceName: true } } },
      },
    },
  });
  if (!r) return null;
  const shared = r.matches.filter((m) => m.status !== "PROPOSED" && m.offeredAt);
  const open = r.matches.some((m) => m.status === "OFFERED" || m.status === "ACCEPTED");
  const backups = r.matches.filter((m) => m.status === "PROPOSED");
  const closed = r.status === "CANCELLED" || Boolean(r.patient?.deletedAt);
  return { ...r, shared, backups: open || closed ? [] : backups, canChoose: !open && !closed && backups.length > 0, closed };
}

export type PatientRequest = NonNullable<Awaited<ReturnType<typeof getPatientRequest>>>;
