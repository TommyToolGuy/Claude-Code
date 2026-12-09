/**
 * Rules-based matching engine (pure logic, no database).
 *
 * How it works, in plain English:
 * 1. ELIGIBILITY: every candidate office must pass all mandatory checks
 *    (active, license-verified, active membership, offers the service,
 *    within the distance limit, not "not accepting", under its own capacity).
 *    Offices that fail are dropped, with the reason recorded.
 * 2. SCORING: eligible offices earn points on five factors. Each factor is a
 *    0–1 fraction multiplied by its admin-configurable weight
 *    (starting weights: proximity 30, specialty 30, insurance 20,
 *    availability 10, network 10).
 * 3. RANKING: highest score first; ties go to the closer office.
 *
 * Compliance notes:
 * - Nothing here depends on which membership plan a practice pays for.
 *   "Network status" means profile verification quality, not plan tier.
 * - Unknown availability is never treated as "available"; it only earns
 *   partial points and is never shown to patients.
 */
import { distanceMiles } from "@/lib/geo";

export type Urgency = "EMERGENCY" | "THIS_WEEK" | "NEXT_FEW_WEEKS" | "FLEXIBLE";
export type PaymentPreference = "INSURANCE" | "SELF_PAY" | "IN_OFFICE_MEMBERSHIP" | "NOT_SURE";
export type Availability = "UNKNOWN" | "ACCEPTING_NEW_PATIENTS" | "LIMITED" | "NOT_ACCEPTING";

export type MatchingWeights = {
  proximity: number;
  specialty: number;
  insurance: number;
  availability: number;
  network: number;
};

export const DEFAULT_WEIGHTS: MatchingWeights = { proximity: 30, specialty: 30, insurance: 20, availability: 10, network: 10 };

export type MatchingConfig = { weights: MatchingWeights; maxDistanceMiles: number };

export type MatchRequest = {
  latitude: number;
  longitude: number;
  serviceSlug: string;
  urgency: Urgency;
  paymentPreference: PaymentPreference;
  insurancePlanSlug?: string | null;
};

export type Candidate = {
  locationId: string;
  dentistId: string;
  practiceSlug: string;
  practiceName: string;
  latitude: number;
  longitude: number;
  practiceStatus: string;
  verificationStatus: string;
  locationActive: boolean;
  hasActiveMembership: boolean;
  availability: Availability;
  offersEmergencyVisits: boolean | null;
  acceptsSelfPay: boolean | null;
  offersMembershipPlan: boolean | null;
  serviceSlugs: string[];
  providerSpecialties: string[];
  providersAllVerified: boolean;
  insurance: { slug: string; participation: "IN_NETWORK" | "OUT_OF_NETWORK_ACCEPTED"; verified: boolean }[];
  monthlyCapacity: number | null;
  referralsThisMonth: number;
};

export type ScoreBreakdown = Record<keyof MatchingWeights, number> & { total: number };

export type ScoredMatch = {
  candidate: Candidate;
  distanceMiles: number;
  score: number;
  breakdown: ScoreBreakdown;
  reasons: string[]; // plain-language "why this practice"
};

export type Exclusion = { candidate: Candidate; reason: ExclusionReason };
export type ExclusionReason =
  | "practice_not_active"
  | "not_verified"
  | "location_inactive"
  | "no_active_membership"
  | "service_not_offered"
  | "too_far"
  | "not_accepting_patients"
  | "at_capacity";

/** Specialist services and the provider specialty words that indicate a specialist. */
const SPECIALIST_KEYWORDS: Record<string, string[]> = {
  orthodontics: ["orthodont"],
  pediatric: ["pediatric"],
  periodontics: ["periodont"],
  endodontics: ["endodont"],
  "oral-surgery": ["oral", "maxillofacial", "surgery"],
  implants: ["implant", "periodont", "oral", "maxillofacial", "prosthodont"],
};

export function checkEligibility(c: Candidate, req: MatchRequest, cfg: MatchingConfig, distance: number): ExclusionReason | null {
  if (c.practiceStatus !== "ACTIVE") return "practice_not_active";
  if (c.verificationStatus !== "VERIFIED") return "not_verified";
  if (!c.locationActive) return "location_inactive";
  if (!c.hasActiveMembership) return "no_active_membership";
  if (!c.serviceSlugs.includes(req.serviceSlug)) return "service_not_offered";
  if (distance > cfg.maxDistanceMiles) return "too_far";
  if (c.availability === "NOT_ACCEPTING") return "not_accepting_patients";
  if (c.monthlyCapacity !== null && c.referralsThisMonth >= c.monthlyCapacity) return "at_capacity";
  return null;
}

function specialtyFactor(c: Candidate, serviceSlug: string) {
  const keywords = SPECIALIST_KEYWORDS[serviceSlug];
  if (!keywords) return 1; // general, cosmetic, emergency: offering the service is a full match
  const specialist = c.providerSpecialties.some((s) => keywords.some((k) => s.toLowerCase().includes(k)));
  return specialist ? 1 : 0.6;
}

function insuranceFactor(c: Candidate, req: MatchRequest) {
  switch (req.paymentPreference) {
    case "INSURANCE": {
      if (!req.insurancePlanSlug) return 0.5;
      const plan = c.insurance.find((i) => i.slug === req.insurancePlanSlug);
      if (!plan) return 0;
      if (plan.participation === "IN_NETWORK") return plan.verified ? 1 : 0.6;
      return 0.4;
    }
    case "SELF_PAY":
      return c.acceptsSelfPay === true ? 1 : c.acceptsSelfPay === null ? 0.4 : 0;
    case "IN_OFFICE_MEMBERSHIP":
      return c.offersMembershipPlan === true ? 1 : 0.3;
    default:
      return 0.5;
  }
}

function availabilityFactor(c: Candidate, urgency: Urgency) {
  const base = c.availability === "ACCEPTING_NEW_PATIENTS" ? 1 : c.availability === "LIMITED" ? 0.5 : 0.3;
  if (urgency === "EMERGENCY") return c.offersEmergencyVisits === true ? base : base * 0.25;
  return base;
}

function networkFactor(c: Candidate) {
  const insuranceConfirmed = c.insurance.length > 0 && c.insurance.every((i) => i.verified);
  return (c.providersAllVerified ? 0.6 : 0) + (insuranceConfirmed ? 0.4 : 0);
}

function reasonsFor(c: Candidate, req: MatchRequest, distance: number, f: Record<keyof MatchingWeights, number>) {
  const r: string[] = [`${distance.toFixed(1)} miles away`];
  if (f.specialty === 1 && SPECIALIST_KEYWORDS[req.serviceSlug]) r.push("Has a specialist for this care");
  else r.push("Offers the care you need");
  if (req.paymentPreference === "INSURANCE" && req.insurancePlanSlug) {
    if (f.insurance === 1) r.push("In network with your plan (confirmed)");
    else if (f.insurance >= 0.6) r.push("Reports being in network with your plan");
    else if (f.insurance > 0) r.push("Accepts your plan out of network");
  }
  if (req.paymentPreference === "SELF_PAY" && c.acceptsSelfPay) r.push("Welcomes self-pay patients");
  if (req.paymentPreference === "IN_OFFICE_MEMBERSHIP" && c.offersMembershipPlan) r.push("Offers an in-office savings plan");
  if (req.urgency === "EMERGENCY" && c.offersEmergencyVisits) r.push("Offers emergency visits");
  if (c.availability === "ACCEPTING_NEW_PATIENTS") r.push("Accepting new patients");
  return r;
}

const round = (n: number) => Math.round(n * 10) / 10;

export function rankCandidates(candidates: Candidate[], req: MatchRequest, cfg: MatchingConfig) {
  const matches: ScoredMatch[] = [];
  const excluded: Exclusion[] = [];

  for (const c of candidates) {
    const distance = distanceMiles(req.latitude, req.longitude, c.latitude, c.longitude);
    const reason = checkEligibility(c, req, cfg, distance);
    if (reason) {
      excluded.push({ candidate: c, reason });
      continue;
    }
    const f = {
      proximity: Math.max(0, 1 - distance / cfg.maxDistanceMiles),
      specialty: specialtyFactor(c, req.serviceSlug),
      insurance: insuranceFactor(c, req),
      availability: availabilityFactor(c, req.urgency),
      network: networkFactor(c),
    };
    const w = cfg.weights;
    const breakdown = {
      proximity: round(f.proximity * w.proximity),
      specialty: round(f.specialty * w.specialty),
      insurance: round(f.insurance * w.insurance),
      availability: round(f.availability * w.availability),
      network: round(f.network * w.network),
    };
    const total = round(Object.values(breakdown).reduce((a, b) => a + b, 0));
    matches.push({
      candidate: c,
      distanceMiles: round(distance),
      score: total,
      breakdown: { ...breakdown, total },
      reasons: reasonsFor(c, req, distance, f),
    });
  }

  matches.sort((a, b) => b.score - a.score || a.distanceMiles - b.distanceMiles);
  return { matches, excluded };
}

/** Parse weights stored in the database, falling back to defaults for anything missing or invalid. */
export function parseWeights(raw: unknown): MatchingWeights {
  const out = { ...DEFAULT_WEIGHTS };
  if (raw && typeof raw === "object") {
    for (const k of Object.keys(out) as (keyof MatchingWeights)[]) {
      const v = (raw as Record<string, unknown>)[k];
      if (typeof v === "number" && v >= 0 && v <= 100) out[k] = v;
    }
  }
  return out;
}
