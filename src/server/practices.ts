import "server-only";
import { cache } from "react";
import { getDb } from "./db";
import { boundingBox, distanceMiles } from "@/lib/geo";
import type { WeeklyHours } from "@/lib/hours";
import type { PracticeStatus, Prisma } from "@/generated/prisma/client";

/** Practices that can appear in public search results. */
const SEARCHABLE: PracticeStatus[] = ["ACTIVE"];
/** Practices whose profile page can be viewed (paused ones show a notice). */
const VIEWABLE: PracticeStatus[] = ["ACTIVE", "PAUSED"];

const practiceInclude = {
  providers: { orderBy: { fullName: "asc" } },
  locations: { where: { isActive: true }, orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
  services: { include: { service: true }, orderBy: { service: { sortOrder: "asc" } } },
  insurance: { include: { insurancePlan: true }, where: { insurancePlan: { isActive: true } }, orderBy: { insurancePlan: { name: "asc" } } },
} satisfies Prisma.DentistInclude;

/** Full public profile for one practice. Deduplicated within a single page request. */
export const getPracticeProfile = cache(async function getPracticeProfile(slug: string) {

  const db = await getDb();
  const practice = await db.dentist.findFirst({
    where: { slug, status: { in: VIEWABLE } },
    include: practiceInclude,
  });
  if (!practice) return null;
  return {
    ...practice,
    locations: practice.locations.map((l) => ({ ...l, hours: (l.hours as WeeklyHours | null) ?? null })),
  };
});

export type PracticeProfile = NonNullable<Awaited<ReturnType<typeof getPracticeProfile>>>;

/** Look up a ZIP code's center point and whether it's in an active service area. */
export async function resolveZip(zip: string) {
  const db = await getDb();
  const row = await db.zipCode.findUnique({ where: { zip }, include: { serviceArea: true } });
  if (!row) return null;
  return {
    zip: row.zip,
    city: row.city,
    state: row.state,
    latitude: row.latitude,
    longitude: row.longitude,
    inServiceArea: Boolean(row.serviceArea?.isActive),
    serviceAreaName: row.serviceArea?.isActive ? row.serviceArea.name : null,
  };
}

export type LocationSearchInput = {
  zip: string;
  radiusMiles: number;
  service?: string;
  insurance?: string;
  emergencyOnly?: boolean;
  /** Only offices that have confirmed they're taking new patients. */
  acceptingOnly?: boolean;
};

export type LocationSearchResult =
  | { ok: false; reason: "unknown_zip" }
  | {
      ok: true;
      origin: NonNullable<Awaited<ReturnType<typeof resolveZip>>>;
      results: Awaited<ReturnType<typeof searchByLocation>>;
    };

/**
 * Location search: finds active practice offices within a radius of a ZIP code,
 * optionally filtered by service, insurance plan and emergency visits.
 * Distance is estimated from ZIP centers until street-level geocoding is added.
 */
export async function searchPractices(input: LocationSearchInput): Promise<LocationSearchResult> {
  const origin = await resolveZip(input.zip);
  if (!origin) return { ok: false, reason: "unknown_zip" };
  const results = await searchByLocation(origin.latitude, origin.longitude, input);
  return { ok: true, origin, results };
}

async function searchByLocation(lat: number, lng: number, input: LocationSearchInput) {

  const box = boundingBox(lat, lng, input.radiusMiles);
  const db = await getDb();
  const locations = await db.dentistLocation.findMany({
    where: {
      isActive: true,
      latitude: { gte: box.minLat, lte: box.maxLat },
      longitude: { gte: box.minLng, lte: box.maxLng },
      ...(input.emergencyOnly ? { offersEmergencyVisits: true } : {}),
      ...(input.acceptingOnly ? { availability: { in: ["ACCEPTING_NEW_PATIENTS" as const, "LIMITED" as const] } } : {}),
      dentist: {
        status: { in: SEARCHABLE },
        ...(input.service ? { services: { some: { service: { slug: input.service } } } } : {}),
        ...(input.insurance ? { insurance: { some: { insurancePlan: { slug: input.insurance } } } } : {}),
      },
    },
    include: { dentist: { include: practiceInclude } },
  });

  return locations
    .map((l) => ({
      location: { ...l, hours: (l.hours as WeeklyHours | null) ?? null, dentist: undefined },
      practice: l.dentist,
      distanceMiles: Math.round(distanceMiles(lat, lng, l.latitude, l.longitude) * 10) / 10,
    }))
    .filter((r) => r.distanceMiles <= input.radiusMiles)
    .sort((a, b) => a.distanceMiles - b.distanceMiles);
}

/** Options for the search filters. */
export async function getFilterOptions() {
  const db = await getDb();
  const [services, insurancePlans] = await Promise.all([
    db.service.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { slug: true, name: true } }),
    db.insurancePlan.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { slug: true, name: true } }),
  ]);
  return { services, insurancePlans };
}

/**
 * Practices with a paid Featured spot right now. Only live, license-verified
 * practices qualify. The order is shuffled on every request so each featured
 * practice gets a fair turn; it never affects matching or search order.
 */
export async function getFeaturedPractices(limit = 4) {
  const db = await getDb();
  const now = new Date();
  const rows = await db.dentist.findMany({
    where: { status: { in: SEARCHABLE }, verificationStatus: "VERIFIED", featuredUntil: { gt: now }, featuredSince: { lte: now } },
    include: practiceInclude,
  });
  return shuffle(rows)
    .slice(0, limit)
    .map((p) => ({ ...p, locations: p.locations.map((l) => ({ ...l, hours: (l.hours as WeeklyHours | null) ?? null })) }));
}

export type FeaturedPractice = Awaited<ReturnType<typeof getFeaturedPractices>>[number];

/** Is this practice's Featured spot active right now? */
export function isFeaturedNow(p: { featuredSince: Date | null; featuredUntil: Date | null; verificationStatus: string; status: string }, now = new Date()) {
  return p.status === "ACTIVE" && p.verificationStatus === "VERIFIED" && !!p.featuredSince && !!p.featuredUntil && p.featuredSince <= now && p.featuredUntil > now;
}

/** Pick up to `limit` featured practices from a search's own results (same filters and distance), in a fair random order. */
export function pickSponsored<T extends { practice: Parameters<typeof isFeaturedNow>[0] & { id: string } }>(results: T[], limit = 2): T[] {
  const seen = new Set<string>();
  const eligible = results.filter((r) => {
    if (!isFeaturedNow(r.practice) || seen.has(r.practice.id)) return false;
    seen.add(r.practice.id);
    return true;
  });
  return shuffle(eligible).slice(0, limit);
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
