import { describe, expect, it } from "vitest";
import { DEFAULT_WEIGHTS, parseWeights, rankCandidates, type Candidate, type MatchRequest } from "@/lib/matching/engine";

const cfg = { weights: DEFAULT_WEIGHTS, maxDistanceMiles: 25 };
const origin = { latitude: 36.0, longitude: -115.0 };

function candidate(over: Partial<Candidate> = {}): Candidate {
  return {
    locationId: over.locationId ?? "loc",
    dentistId: "d",
    practiceSlug: "p",
    practiceName: "P",
    latitude: 36.0,
    longitude: -115.05,
    practiceStatus: "ACTIVE",
    verificationStatus: "VERIFIED",
    locationActive: true,
    hasActiveMembership: true,
    availability: "ACCEPTING_NEW_PATIENTS",
    offersEmergencyVisits: true,
    acceptsSelfPay: true,
    offersMembershipPlan: false,
    serviceSlugs: ["general", "implants"],
    providerSpecialties: [],
    providersAllVerified: true,
    insurance: [{ slug: "delta", participation: "IN_NETWORK", verified: true }],
    monthlyCapacity: 10,
    referralsThisMonth: 0,
    ...over,
  };
}

const req: MatchRequest = { ...origin, serviceSlug: "general", urgency: "THIS_WEEK", paymentPreference: "INSURANCE", insurancePlanSlug: "delta" };

describe("eligibility filters (applied before scoring)", () => {
  const cases: [string, Partial<Candidate>, string][] = [
    ["unverified practice", { verificationStatus: "UNVERIFIED" }, "not_verified"],
    ["paused practice", { practiceStatus: "PAUSED" }, "practice_not_active"],
    ["no membership", { hasActiveMembership: false }, "no_active_membership"],
    ["service not offered", { serviceSlugs: ["orthodontics"] }, "service_not_offered"],
    ["too far", { latitude: 37.0 }, "too_far"],
    ["not accepting", { availability: "NOT_ACCEPTING" }, "not_accepting_patients"],
    ["at capacity", { monthlyCapacity: 3, referralsThisMonth: 3 }, "at_capacity"],
    ["inactive office", { locationActive: false }, "location_inactive"],
  ];
  for (const [name, over, reason] of cases) {
    it(`excludes: ${name}`, () => {
      const { matches, excluded } = rankCandidates([candidate(over)], req, cfg);
      expect(matches).toHaveLength(0);
      expect(excluded[0].reason).toBe(reason);
    });
  }
  it("no capacity limit means no cap", () => {
    expect(rankCandidates([candidate({ monthlyCapacity: null, referralsThisMonth: 999 })], req, cfg).matches).toHaveLength(1);
  });
});

describe("scoring", () => {
  it("a perfect nearby match scores close to 100", () => {
    const { matches } = rankCandidates([candidate({ latitude: 36.0, longitude: -115.0 })], req, cfg);
    expect(matches[0].score).toBeGreaterThan(99);
    expect(matches[0].breakdown.total).toBe(matches[0].score);
  });
  it("closer practices rank higher when everything else is equal", () => {
    const near = candidate({ locationId: "near", longitude: -115.02 });
    const far = candidate({ locationId: "far", longitude: -115.2 });
    const { matches } = rankCandidates([far, near], req, cfg);
    expect(matches.map((m) => m.candidate.locationId)).toEqual(["near", "far"]);
  });
  it("in-network confirmed beats plan not accepted", () => {
    const inNet = candidate({ locationId: "in" });
    const none = candidate({ locationId: "none", insurance: [] });
    const { matches } = rankCandidates([none, inNet], req, cfg);
    expect(matches[0].candidate.locationId).toBe("in");
    expect(matches.find((m) => m.candidate.locationId === "none")!.breakdown.insurance).toBe(0);
  });
  it("specialists get full specialty points for specialist care", () => {
    const r = { ...req, serviceSlug: "implants" };
    const spec = candidate({ locationId: "s", providerSpecialties: ["Implant dentistry"] });
    const gen = candidate({ locationId: "g" });
    const { matches } = rankCandidates([gen, spec], r, cfg);
    expect(matches[0].candidate.locationId).toBe("s");
    expect(matches[1].breakdown.specialty).toBe(18);
  });
  it("emergency requests favor offices that offer emergency visits", () => {
    const r = { ...req, urgency: "EMERGENCY" as const };
    const yes = candidate({ locationId: "yes", longitude: -115.1 });
    const no = candidate({ locationId: "no", offersEmergencyVisits: false });
    expect(rankCandidates([no, yes], r, cfg).matches[0].candidate.locationId).toBe("yes");
  });
  it("unknown availability earns only partial points", () => {
    const { matches } = rankCandidates([candidate({ availability: "UNKNOWN" })], req, cfg);
    expect(matches[0].breakdown.availability).toBe(3);
  });
  it("uses admin-configured weights", () => {
    const w = { proximity: 100, specialty: 0, insurance: 0, availability: 0, network: 0 };
    const { matches } = rankCandidates([candidate({ latitude: 36.0, longitude: -115.0 })], req, { weights: w, maxDistanceMiles: 25 });
    expect(matches[0].score).toBe(100);
  });
});

describe("parseWeights", () => {
  it("falls back to defaults for bad values", () => {
    expect(parseWeights({ proximity: 50, specialty: "x", insurance: -5 })).toEqual({ ...DEFAULT_WEIGHTS, proximity: 50 });
    expect(parseWeights(null)).toEqual(DEFAULT_WEIGHTS);
  });
});
