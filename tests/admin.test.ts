import { describe, expect, it } from "vitest";
import Stripe from "stripe";
import { can } from "@/lib/permissions";
import { mapStripeStatus, fromUnix, REFERRAL_ELIGIBLE_STATUSES } from "@/lib/stripe-mapping";
import { pct, usd } from "@/lib/format";

describe("admin permissions", () => {
  it("owners can do everything", () => {
    for (const p of ["team.manage", "billing.manage", "matching.manage", "referrals.view_identity"] as const) {
      expect(can("OWNER", p)).toBe(true);
    }
  });
  it("analysts never see patient identity or change anything", () => {
    expect(can("ANALYST", "referrals.view_identity")).toBe(false);
    expect(can("ANALYST", "referrals.manage")).toBe(false);
    expect(can("ANALYST", "dentists.manage")).toBe(false);
    expect(can("ANALYST", "compliance.view")).toBe(false);
    expect(can("ANALYST", "analytics.view")).toBe(true);
  });
  it("operations cannot change billing, matching or the team", () => {
    expect(can("OPERATIONS", "billing.manage")).toBe(false);
    expect(can("OPERATIONS", "matching.manage")).toBe(false);
    expect(can("OPERATIONS", "team.manage")).toBe(false);
    expect(can("OPERATIONS", "dentists.manage")).toBe(true);
  });
  it("no role means no access", () => {
    expect(can(null, "analytics.view")).toBe(false);
  });
});

describe("Stripe status mapping", () => {
  it("maps every Stripe status", () => {
    expect(mapStripeStatus("active")).toBe("ACTIVE");
    expect(mapStripeStatus("trialing")).toBe("TRIALING");
    expect(mapStripeStatus("past_due")).toBe("PAST_DUE");
    expect(mapStripeStatus("unpaid")).toBe("UNPAID");
    expect(mapStripeStatus("paused")).toBe("UNPAID");
    expect(mapStripeStatus("incomplete")).toBe("INCOMPLETE");
    expect(mapStripeStatus("incomplete_expired")).toBe("CANCELED");
    expect(mapStripeStatus("canceled")).toBe("CANCELED");
  });
  it("only paying or grace-period memberships get referrals", () => {
    expect(REFERRAL_ELIGIBLE_STATUSES).toEqual(["ACTIVE", "TRIALING", "PAST_DUE"]);
  });
  it("converts unix seconds", () => {
    expect(fromUnix(0)?.toISOString()).toBe("1970-01-01T00:00:00.000Z");
    expect(fromUnix(null)).toBeNull();
  });
});

describe("Stripe webhook signatures", () => {
  it("accepts a correctly signed payload and rejects a tampered one", async () => {
    const secret = "whsec_test_secret";
    const payload = JSON.stringify({ id: "evt_1", type: "invoice.paid", data: { object: {} } });
    const crypto = Stripe.createSubtleCryptoProvider();
    const header = await Stripe.webhooks.generateTestHeaderStringAsync({ payload, secret, cryptoProvider: crypto });
    const event = await Stripe.webhooks.constructEventAsync(payload, header, secret, undefined, crypto);
    expect(event.id).toBe("evt_1");
    await expect(
      Stripe.webhooks.constructEventAsync(payload.replace("evt_1", "evt_2"), header, secret, undefined, crypto),
    ).rejects.toThrow();
  });
});

describe("format helpers", () => {
  it("formats money and percentages", () => {
    expect(usd(19900)).toMatch(/\$199/);
    expect(pct(0.25)).toBe("25%");
    expect(pct(null)).toBe("—");
  });
});
