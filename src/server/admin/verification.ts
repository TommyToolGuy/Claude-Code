import "server-only";
import { getDb } from "@/server/db";

/** Practices waiting for an admin to check them. */
export async function getVerificationQueue() {
  const db = await getDb();
  return db.dentist.findMany({
    where: {
      status: { notIn: ["ARCHIVED"] },
      OR: [
        { verificationStatus: "PENDING" },
        { verificationStatus: "VERIFIED", providers: { some: { verificationStatus: { not: "VERIFIED" } } } },
      ],
    },
    orderBy: { verificationSubmittedAt: "asc" },
    select: {
      id: true,
      practiceName: true,
      status: true,
      verificationStatus: true,
      verificationSubmittedAt: true,
      isSampleData: true,
      _count: { select: { providers: true } },
      locations: { where: { isPrimary: true }, select: { city: true }, take: 1 },
    },
  });
}

export async function getPracticeForReview(id: string) {
  const db = await getDb();
  return db.dentist.findUnique({
    where: { id },
    include: {
      providers: { orderBy: { createdAt: "asc" } },
      locations: { orderBy: { isPrimary: "desc" } },
      services: { include: { service: { select: { name: true } } } },
      insurance: { include: { insurancePlan: { select: { name: true } } } },
      members: { include: { user: { select: { email: true, firstName: true, lastName: true } } } },
      agreements: { orderBy: { acceptedAt: "desc" }, take: 5 },
    },
  });
}
