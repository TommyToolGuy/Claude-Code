/**
 * Consent wording shown to patients. DRAFT — requires attorney review before launch.
 * Whenever this text changes, bump CONSENT_VERSION. Each consent record stores the
 * version and the exact text the patient saw.
 */
export const CONSENT_VERSION = "2027-01-draft-3"; // draft-3: the call/email consent sentence is now shown and ticked, like the text one

export function shareConsentText(practiceNames: string[]) {
  const list = practiceNames.length === 1 ? practiceNames[0] : `${practiceNames.slice(0, -1).join(", ")} and ${practiceNames.at(-1)}`;
  return `I agree that Smile 702 may share my name, contact details and the request details I entered (ZIP code, type of care, timing and insurance preference) with ${list} so ${practiceNames.length === 1 ? "this practice" : "these practices"} can contact me about scheduling an appointment. I understand Smile 702 is not a dental provider, that I am not obligated to book, and that I can withdraw this permission at any time using the private link Smile 702 sends me or by contacting Smile 702.`;
}

export const SMS_UPDATES_CONSENT_TEXT =
  "Text me updates from Smile 702 about this request (no more than 5 messages). Message and data rates may apply. Reply STOP to opt out. Texts never include details about my care.";

export const TERMS_CONSENT_TEXT =
  "I have read and agree to the Terms of Service and Privacy Policy, and I confirm I am 18 or older or a parent/guardian requesting care for a minor.";

export const contactConsentText = (method: "phone" | "email" | "sms") =>
  ({
    phone: "The practice may call me at the phone number I provided.",
    email: "The practice may email me at the email address I provided.",
    sms: "The practice may send me text messages at the number I provided. Message and data rates may apply. Reply STOP to opt out.",
  })[method];
