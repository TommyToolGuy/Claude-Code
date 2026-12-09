import type { MatchOutcome, MatchStatus, ReferralStatus } from "@/generated/prisma/client";

/**
 * Works out a referral's overall status from its matches. Pure function so it
 * can be tested without a database.
 */
export function deriveReferralStatus(
  current: ReferralStatus,
  matches: { status: MatchStatus; outcome: MatchOutcome | null }[],
): ReferralStatus {
  // Patient-side or admin-side final states are never overwritten here.
  if (current === "CANCELLED" || current === "DRAFT" || current === "NO_MATCH") return current;

  const accepted = matches.filter((m) => m.status === "ACCEPTED");
  if (accepted.length) {
    if (accepted.some((m) => m.outcome === "COMPLETED")) return "COMPLETED";
    if (accepted.some((m) => m.outcome === "APPOINTMENT_SCHEDULED")) return "APPOINTMENT_SCHEDULED";
    return "ACCEPTED";
  }
  if (matches.some((m) => m.status === "OFFERED")) return "SENT_TO_PRACTICE";

  const responded = matches.filter((m) => m.status === "DECLINED" || m.status === "EXPIRED");
  if (responded.length) return responded.some((m) => m.status === "DECLINED") ? "DECLINED_ALL" : "EXPIRED";
  return current;
}

/** Outcomes that close a referral for the practice (moves it to History). */
export const FINAL_OUTCOMES: MatchOutcome[] = ["COMPLETED", "UNABLE_TO_REACH", "PATIENT_DECLINED"];

export const OUTCOME_LABELS: Record<MatchOutcome, string> = {
  CONTACTED: "Contacted the patient",
  APPOINTMENT_SCHEDULED: "Appointment scheduled",
  COMPLETED: "Visit completed",
  UNABLE_TO_REACH: "Couldn't reach the patient",
  PATIENT_DECLINED: "Patient chose not to book",
};

export const DECLINE_REASONS = [
  "Not accepting new patients right now",
  "We don't offer this type of care",
  "We can't take this insurance or payment type",
  "No appointments in the requested time frame",
  "Too far from our office",
  "Other",
] as const;
