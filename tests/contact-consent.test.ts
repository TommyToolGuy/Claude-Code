import { describe, expect, it } from "vitest";
import { contactMethodIssues } from "@/lib/intake";
import { contactConsentText } from "@/content/consent";

describe("contact consent", () => {
  const base = { phone: "7025550199", email: "a@example.com" };
  for (const method of ["phone", "email", "sms"] as const) {
    it(`${method}: the sentence must be ticked`, () => {
      expect(contactMethodIssues({ ...base, preferredContact: method }).consentContact).toBeTruthy();
      expect(contactMethodIssues({ ...base, preferredContact: method, consentContact: true }).consentContact).toBeUndefined();
      expect(contactConsentText(method).length).toBeGreaterThan(20);
    });
  }
});
