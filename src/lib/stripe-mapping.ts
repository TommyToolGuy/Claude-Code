import type { SubscriptionStatus } from "@/generated/prisma/client";

/** Converts Stripe's subscription status to ours. Pure, so it can be tested. */
export function mapStripeStatus(status: string): SubscriptionStatus {
  switch (status) {
    case "active":
      return "ACTIVE";
    case "trialing":
      return "TRIALING";
    case "past_due":
      return "PAST_DUE";
    case "unpaid":
    case "paused":
      return "UNPAID";
    case "incomplete":
      return "INCOMPLETE";
    default:
      return "CANCELED"; // canceled, incomplete_expired
  }
}

export const fromUnix = (s: number | null | undefined) => (typeof s === "number" ? new Date(s * 1000) : null);

/**
 * Membership statuses that can receive referrals. PAST_DUE is included as a
 * grace period while Stripe retries a failed card; Stripe then moves the
 * subscription to unpaid or canceled, which stops referrals.
 */
export const REFERRAL_ELIGIBLE_STATUSES: SubscriptionStatus[] = ["ACTIVE", "TRIALING", "PAST_DUE"];
