import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, newTotpSecret, otpauthUri, stepFor, totpAt, verifyTotp } from "@/lib/totp";
import { hasSmsVersion, maskRecipient, renderEmail, renderSms } from "@/lib/notification-templates";
import { sendEmail, sendSms } from "@/lib/messaging";
import { geocodeAddress } from "@/lib/geocode";

describe("two-step codes (RFC 6238)", () => {
  const secret = base32Encode(new TextEncoder().encode("12345678901234567890"));
  it("matches the RFC test vectors", async () => {
    expect(secret).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(await totpAt(secret, stepFor(59_000))).toBe("287082");
    expect(await totpAt(secret, stepFor(1_111_111_109_000))).toBe("081804");
  });
  it("accepts the current code once and allows one step of drift", async () => {
    const now = 1_700_000_000_000;
    const code = await totpAt(secret, stepFor(now));
    const step = await verifyTotp(secret, code, now, null);
    expect(step).toBe(stepFor(now));
    expect(await verifyTotp(secret, code, now, step)).toBeNull(); // replay blocked
    expect(await verifyTotp(secret, await totpAt(secret, stepFor(now) - 1), now, null)).not.toBeNull();
    expect(await verifyTotp(secret, await totpAt(secret, stepFor(now) - 3), now, null)).toBeNull();
    expect(await verifyTotp(secret, "12345", now, null)).toBeNull();
  });
  it("round-trips base32 and builds an authenticator link", () => {
    const s = newTotpSecret();
    expect(s).toHaveLength(32);
    expect(base32Encode(base32Decode(s))).toBe(s);
    expect(otpauthUri(s, "a@example.com")).toMatch(/^otpauth:\/\/totp\/Smile702%3Aa%40example\.com\?secret=/);
  });
});

describe("message wording never carries health details", () => {
  it("practice alerts only link to the portal", () => {
    const e = renderEmail("practice_new_request", { link: "https://x.test/dashboard/referrals/abc", expiresHours: 48 });
    expect(e.subject).toBe("New patient request on Smile702");
    expect(e.text).toContain("https://x.test/dashboard/referrals/abc");
    expect(e.html).not.toMatch(/implant|emergency|insurance/i);
  });
  it("patient messages show only the reference and private link", () => {
    const sms = renderSms("patient_choose_next", { reference: "S7-ABCDEFGH", link: "https://x.test/request/t" })!;
    expect(sms).toContain("S7-ABCDEFGH");
    expect(sms.length).toBeLessThan(200);
    expect(hasSmsVersion("auth_password_reset")).toBe(false);
  });
  it("escapes HTML", () => {
    expect(renderEmail("practice_verification_approved", { link: 'https://x.test/"><script>' }).html).not.toContain("<script>");
  });
  it("masks addresses", () => {
    expect(maskRecipient("jane@example.com")).toBe("j•••@example.com");
    expect(maskRecipient("7025550123")).toBe("•••-•••-0123");
  });
});

describe("email and text providers", () => {
  const msg = { to: "a@example.com", subject: "S", text: "T", html: "<p>T</p>" };
  it("log mode sends nothing", async () => {
    expect(await sendEmail({}, msg, () => Promise.reject(new Error("should not fetch")))).toEqual({ ok: true, provider: "log" });
    expect((await sendSms({}, { to: "7025550123", body: "x" })).ok).toBe(false); // off by default
  });
  it("signs Amazon SES requests", async () => {
    let seen: Request | null = null;
    const res = await sendEmail(
      { EMAIL_PROVIDER: "ses", EMAIL_FROM: "no-reply@x.test", AWS_SES_REGION: "us-west-2", AWS_SES_ACCESS_KEY_ID: "AKIDEXAMPLE", AWS_SES_SECRET_ACCESS_KEY: "secret" },
      msg,
      async (r) => {
        seen = r;
        return new Response(JSON.stringify({ MessageId: "m-1" }), { status: 200 });
      },
    );
    expect(res).toEqual({ ok: true, provider: "ses", id: "m-1" });
    expect(seen!.url).toBe("https://email.us-west-2.amazonaws.com/v2/email/outbound-emails");
    expect(seen!.headers.get("authorization")).toMatch(/^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\/\d{8}\/us-west-2\/ses\/aws4_request/);
  });
  it("sends Twilio texts and retries only temporary failures", async () => {
    const env = { SMS_PROVIDER: "twilio", TWILIO_ACCOUNT_SID: "AC1", TWILIO_AUTH_TOKEN: "tok", TWILIO_MESSAGING_SERVICE_SID: "MG1" };
    let body = "";
    const ok = await sendSms(env, { to: "(702) 555-0123", body: "hi" }, async (r) => {
      body = await r.text();
      return new Response(JSON.stringify({ sid: "SM1" }), { status: 201 });
    });
    expect(ok).toEqual({ ok: true, provider: "twilio", id: "SM1" });
    expect(new URLSearchParams(body).get("To")).toBe("+17025550123");
    const busy = await sendSms(env, { to: "7025550123", body: "hi" }, async () => new Response("{}", { status: 503 }));
    expect(busy.ok === false && busy.retry).toBe(true);
    const bad = await sendSms(env, { to: "7025550123", body: "hi" }, async () => new Response(JSON.stringify({ message: "unsubscribed" }), { status: 400 }));
    expect(bad.ok === false && !bad.retry).toBe(true);
  });
});

describe("office geocoding", () => {
  const addr = { addressLine1: "1 Test St", city: "Las Vegas", state: "NV", zip: "89146" };
  const center = { latitude: 36.14, longitude: -115.22 };
  it("uses the ZIP center without a key", async () => {
    expect(await geocodeAddress(addr, center, undefined)).toEqual({ ...center, source: "zip_centroid" });
  });
  it("uses Google's result when it's near the ZIP, and ignores far-off results", async () => {
    const near = async () => new Response(JSON.stringify({ status: "OK", results: [{ geometry: { location: { lat: 36.15, lng: -115.21 } } }] }));
    expect(await geocodeAddress(addr, center, "k", near)).toEqual({ latitude: 36.15, longitude: -115.21, source: "google" });
    const far = async () => new Response(JSON.stringify({ status: "OK", results: [{ geometry: { location: { lat: 40.7, lng: -74 } } }] }));
    expect((await geocodeAddress(addr, center, "k", far)).source).toBe("zip_centroid");
  });
});
