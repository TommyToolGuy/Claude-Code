import "server-only";
import { getDb } from "./db";

/**
 * Public confirmation details for a referral reference code.
 * Returns NO patient identity: only status and the practices involved.
 */
export async function getReferralConfirmation(reference: string) {
  if (!/^S7-[2-9A-Z]{8}$/.test(reference)) return null;
  const db = await getDb();
  return db.referral.findUnique({
    where: { reference },
    select: {
      reference: true,
      mode: true,
      status: true,
      urgency: true,
      createdAt: true,
      matches: {
        where: { status: { in: ["OFFERED", "ACCEPTED", "PROPOSED"] } },
        orderBy: { rank: "asc" },
        select: {
          status: true,
          distanceMiles: true,
          dentist: { select: { slug: true, practiceName: true, phone: true, isSampleData: true } },
          location: { select: { name: true, addressLine1: true, addressLine2: true, city: true, state: true, zip: true, phone: true } },
        },
      },
    },
  });
}
