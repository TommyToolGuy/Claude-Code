import { describe, expect, it } from "vitest";
import { deriveReferralStatus } from "@/lib/referral-status";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { locationSchema, registrationSchema, slugify } from "@/lib/dentist-forms";

describe("deriveReferralStatus", () => {
  const m = (status: "OFFERED" | "ACCEPTED" | "DECLINED" | "EXPIRED" | "PROPOSED" | "WITHDRAWN", outcome: null | "COMPLETED" | "APPOINTMENT_SCHEDULED" | "CONTACTED" = null) => ({ status, outcome });

  it("is sent while any offer is open", () => {
    expect(deriveReferralStatus("SENT_TO_PRACTICE", [m("OFFERED"), m("DECLINED")])).toBe("SENT_TO_PRACTICE");
  });
  it("is accepted once a practice accepts", () => {
    expect(deriveReferralStatus("SENT_TO_PRACTICE", [m("ACCEPTED"), m("OFFERED")])).toBe("ACCEPTED");
  });
  it("follows the furthest outcome", () => {
    expect(deriveReferralStatus("ACCEPTED", [m("ACCEPTED", "APPOINTMENT_SCHEDULED")])).toBe("APPOINTMENT_SCHEDULED");
    expect(deriveReferralStatus("ACCEPTED", [m("ACCEPTED", "CONTACTED"), m("ACCEPTED", "COMPLETED")])).toBe("COMPLETED");
  });
  it("does not pass the patient on when everyone declines", () => {
    expect(deriveReferralStatus("SENT_TO_PRACTICE", [m("DECLINED"), m("PROPOSED")])).toBe("DECLINED_ALL");
  });
  it("is expired when offers time out", () => {
    expect(deriveReferralStatus("SENT_TO_PRACTICE", [m("EXPIRED")])).toBe("EXPIRED");
  });
  it("never overwrites a cancelled referral", () => {
    expect(deriveReferralStatus("CANCELLED", [m("ACCEPTED")])).toBe("CANCELLED");
  });
});

describe("passwords", () => {
  it("hashes and verifies", async () => {
    const h = await hashPassword("correct horse battery 9");
    expect(h.startsWith("pbkdf2-sha256$")).toBe(true);
    expect(h).not.toContain("correct horse");
    expect(await verifyPassword("correct horse battery 9", h)).toBe(true);
    expect(await verifyPassword("wrong", h)).toBe(false);
  });
  it("uses a new salt each time", async () => {
    expect(await hashPassword("same-password-1")).not.toBe(await hashPassword("same-password-1"));
  });
  it("rejects malformed hashes", async () => {
    expect(await verifyPassword("x", "plain-text")).toBe(false);
    expect(await verifyPassword("x", "pbkdf2-sha256$1$AA$AA")).toBe(false);
  });
});

describe("dentist forms", () => {
  const valid = {
    practiceName: "Test Dental",
    practicePhone: "702.555.0100",
    website: "testdental.example.com",
    addressLine1: "1 Main St",
    city: "Henderson",
    zip: "89052",
    dentistName: "Dr. Test Person",
    credentials: "DDS",
    licenseNumber: "nv-123",
    services: ["general"],
    firstName: "Test",
    lastName: "Person",
    email: "Test@Example.com",
    password: "a-good-password-1",
    confirmPassword: "a-good-password-1",
    agreeAgreement: "on",
    attest: "on",
  };
  it("accepts and normalizes a valid registration", () => {
    const r = registrationSchema.parse(valid);
    expect(r.practicePhone).toBe("(702) 555-0100");
    expect(r.website).toBe("https://testdental.example.com");
    expect(r.email).toBe("test@example.com");
    expect(r.licenseNumber).toBe("NV-123");
  });
  it("requires the agreement, matching passwords and a service", () => {
    const r = registrationSchema.safeParse({ ...valid, agreeAgreement: undefined, confirmPassword: "nope", services: [] });
    expect(r.success).toBe(false);
    const paths = r.error!.issues.map((i) => i.path.join("."));
    expect(paths).toEqual(expect.arrayContaining(["agreeAgreement", "services"]));
  });
  it("rejects weak passwords", () => {
    expect(registrationSchema.safeParse({ ...valid, password: "short", confirmPassword: "short" }).success).toBe(false);
    expect(registrationSchema.safeParse({ ...valid, password: "onlyletterslong", confirmPassword: "onlyletterslong" }).success).toBe(false);
  });
  it("checks office hours", () => {
    const base = { addressLine1: "1 Main St", city: "Las Vegas", zip: "89101", availability: "UNKNOWN", offersEmergencyVisits: "unknown" };
    expect(locationSchema.safeParse({ ...base, hours: { mon: { open: "09:00", close: "17:00", closed: false } } }).success).toBe(true);
    expect(locationSchema.safeParse({ ...base, hours: { mon: { open: "17:00", close: "09:00", closed: false } } }).success).toBe(false);
    expect(locationSchema.safeParse({ ...base, hours: { mon: { open: "", close: "", closed: true } } }).success).toBe(true);
  });
  it("makes URL-safe slugs", () => {
    expect(slugify("Smith & Jones Dental, LLC")).toBe("smith-and-jones-dental-llc");
  });
});
