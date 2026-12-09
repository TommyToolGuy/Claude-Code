import "server-only";
import { getDb } from "./db";
import { boundingBox } from "@/lib/geo";
import { REFERRAL_ELIGIBLE_STATUSES } from "@/lib/stripe-mapping";
import { parseWeights, rankCandidates, type Candidate, type MatchRequest, type MatchingConfig } from "@/lib/matching/engine";

/** The active admin-configured matching rules (falls back to the spec's defaults). */
export async function getActiveMatchingConfig(): Promise<
  MatchingConfig & { version: number; offerExpiryHours: number; maxPracticesPerReferral: number; defaultMonthlyCapacity: number }
> {
  const db = await getDb();
  const row = await db.matchingConfig.findFirst({ where: { isActive: true }, orderBy: { version: "desc" } });
  return {
    version: row?.version ?? 0,
    weights: parseWeights(row?.weights),
    maxDistanceMiles: row?.maxDistanceMiles ?? 25,
    offerExpiryHours: row?.offerExpiryHours ?? 48,
    maxPracticesPerReferral: Math.min(3, Math.max(1, row?.maxPracticesPerReferral ?? 3)),
    defaultMonthlyCapacity: row?.defaultMonthlyCapacity ?? 20,
  };
}

function startOfMonth() {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}

/**
 * Loads candidate offices near the patient and runs the matching engine.
 * Always reads fresh data (no caching) so capacity and status are current.
 */
export async function findMatches(req: MatchRequest) {
  const db = await getDb();
  const config = await getActiveMatchingConfig();
  const box = boundingBox(req.latitude, req.longitude, config.maxDistanceMiles);
  const now = new Date();

  const locations = await db.dentistLocation.findMany({
    where: {
      latitude: { gte: box.minLat, lte: box.maxLat },
      longitude: { gte: box.minLng, lte: box.maxLng },
      dentist: { services: { some: { service: { slug: req.serviceSlug } } } },
    },
    include: {
      dentist: {
        include: {
          services: { include: { service: { select: { slug: true } } } },
          insurance: { include: { insurancePlan: { select: { slug: true, isActive: true } } } },
          providers: { select: { specialty: true, verificationStatus: true } },
          subscriptions: {
            where: { status: { in: REFERRAL_ELIGIBLE_STATUSES }, OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gte: now } }] },
            select: { id: true },
          },
          _count: {
            select: { matches: { where: { status: { in: ["OFFERED", "ACCEPTED"] }, offeredAt: { gte: startOfMonth() } } } },
          },
        },
      },
    },
  });

  const candidates: Candidate[] = locations.map((l) => {
    const d = l.dentist;
    return {
      locationId: l.id,
      dentistId: d.id,
      practiceSlug: d.slug,
      practiceName: d.practiceName,
      latitude: l.latitude,
      longitude: l.longitude,
      practiceStatus: d.status,
      verificationStatus: d.verificationStatus,
      locationActive: l.isActive,
      hasActiveMembership: d.subscriptions.length > 0,
      availability: l.availability,
      offersEmergencyVisits: l.offersEmergencyVisits,
      acceptsSelfPay: d.acceptsSelfPay,
      offersMembershipPlan: d.offersMembershipPlan,
      serviceSlugs: d.services.map((s) => s.service.slug),
      providerSpecialties: d.providers.map((p) => p.specialty ?? "").filter(Boolean),
      providersAllVerified: d.providers.length > 0 && d.providers.every((p) => p.verificationStatus === "VERIFIED"),
      insurance: d.insurance
        .filter((i) => i.insurancePlan.isActive)
        .map((i) => ({ slug: i.insurancePlan.slug, participation: i.participation, verified: i.verificationStatus === "VERIFIED" })),
      monthlyCapacity: d.monthlyReferralCapacity,
      referralsThisMonth: d._count.matches,
    };
  });

  const ranked = rankCandidates(candidates, req, config);
  // Show each practice once (its best-scoring office), so patients see distinct choices.
  const seen = new Set<string>();
  ranked.matches = ranked.matches.filter((m) => (seen.has(m.candidate.dentistId) ? false : (seen.add(m.candidate.dentistId), true)));
  // Attach display details for the patient-facing results.
  const byId = new Map(locations.map((l) => [l.id, l]));
  return {
    config,
    excluded: ranked.excluded,
    matches: ranked.matches.map((m) => {
      const l = byId.get(m.candidate.locationId)!;
      return {
        ...m,
        display: {
          practiceSlug: l.dentist.slug,
          practiceName: l.dentist.practiceName,
          isSampleData: l.dentist.isSampleData,
          locationName: l.name,
          address: `${l.addressLine1}${l.addressLine2 ? `, ${l.addressLine2}` : ""}, ${l.city}, ${l.state} ${l.zip}`,
          city: l.city,
          phone: l.phone ?? l.dentist.phone,
        },
      };
    }),
  };
}

export type MatchResult = Awaited<ReturnType<typeof findMatches>>["matches"][number];
