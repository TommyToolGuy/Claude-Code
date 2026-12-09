/**
 * Email and text message wording.
 *
 * Privacy rule: no message ever includes a patient's name, contact details,
 * type of care, insurance or any other health detail. Messages only say that
 * something happened and link to a signed-in page (practices, staff) or a
 * private link (patients). That keeps health information out of inboxes,
 * phones' lock screens and the email/SMS providers' logs.
 */

type Vars = Record<string, string | number | boolean | undefined>;

export type TemplateName =
  | "practice_new_request"
  | "practice_offer_reminder"
  | "practice_registration_received"
  | "practice_verification_approved"
  | "practice_verification_rejected"
  | "practice_patient_deleted"
  | "auth_password_reset"
  | "auth_password_changed"
  | "auth_two_step_changed"
  | "patient_request_received"
  | "patient_request_accepted"
  | "patient_choose_next"
  | "patient_no_match"
  | "privacy_request_received"
  | "admin_privacy_request"
  | "admin_contact_message";

type Rendered = { subject: string; lines: string[]; cta?: { label: string; url: string }; sms?: string; footer?: string };

const PRACTICE_FOOTER = "You're receiving this because you're a member of a practice on Smile702. Patient details are only shown after you sign in.";
const PATIENT_FOOTER =
  "You're receiving this because you asked Smile702 to connect you with a dentist. Keep this link private: anyone with it can see your request. Smile702 is free for patients and is not a dental provider.";

const s = (v: Vars, k: string) => String(v[k] ?? "");

const TEMPLATES: Record<TemplateName, (v: Vars) => Rendered> = {
  practice_new_request: (v) => ({
    subject: "New patient request on Smile702",
    lines: [
      "Your practice has a new patient request.",
      `Please sign in to see the details and accept or decline within ${s(v, "expiresHours")} hours. After that, the request expires.`,
    ],
    cta: { label: "View request", url: s(v, "link") },
    sms: `Smile702: your practice has a new patient request. Sign in to respond within ${s(v, "expiresHours")} hours: ${s(v, "link")}`,
    footer: PRACTICE_FOOTER,
  }),
  practice_offer_reminder: (v) => ({
    subject: "Reminder: a patient request is waiting",
    lines: [`A patient request sent to your practice expires in about ${s(v, "hoursLeft")} hours.`, "Please sign in to accept or decline."],
    cta: { label: "Respond now", url: s(v, "link") },
    sms: `Smile702 reminder: a patient request expires in about ${s(v, "hoursLeft")} hours. ${s(v, "link")}`,
    footer: PRACTICE_FOOTER,
  }),
  practice_registration_received: (v) => ({
    subject: "We received your Smile702 application",
    lines: [
      "Thanks for applying to join Smile702.",
      "Our team checks every dentist's license with the Nevada State Board of Dental Examiners before a practice goes live. We'll email you when the review is done.",
    ],
    cta: { label: "Go to your dashboard", url: s(v, "link") },
    footer: PRACTICE_FOOTER,
  }),
  practice_verification_approved: (v) => ({
    subject: "Your practice is live on Smile702",
    lines: ["Good news: we verified your practice and it now appears in patient searches.", "Keep your services, insurance and hours up to date so patients are matched correctly."],
    cta: { label: "Open your dashboard", url: s(v, "link") },
    footer: PRACTICE_FOOTER,
  }),
  practice_verification_rejected: (v) => ({
    subject: "Your Smile702 application needs changes",
    lines: ["We couldn't verify your practice yet. Please sign in to see what needs to change, then send it for review again."],
    cta: { label: "See what to change", url: s(v, "link") },
    footer: PRACTICE_FOOTER,
  }),
  practice_patient_deleted: (v) => ({
    subject: "A patient asked us to delete their information",
    lines: [
      "A patient whose request your practice accepted has asked Smile702 to delete their information.",
      "Please sign in to see which request it was, and delete or restrict the details you received through Smile702 as your own records policy and the law allow.",
    ],
    cta: { label: "See the request", url: s(v, "link") },
    footer: PRACTICE_FOOTER,
  }),
  auth_password_reset: (v) => ({
    subject: "Reset your Smile702 password",
    lines: [
      `Someone (hopefully you) asked to reset the password for this account. The link works once and expires in ${s(v, "minutes")} minutes.`,
      "If you didn't ask for this, you can ignore this email. Your password won't change.",
    ],
    cta: { label: "Choose a new password", url: s(v, "link") },
  }),
  auth_password_changed: () => ({
    subject: "Your Smile702 password was changed",
    lines: ["The password for your Smile702 account was just changed, and other devices were signed out.", "If this wasn't you, contact us right away."],
  }),
  auth_two_step_changed: (v) => ({
    subject: v.enabled ? "Two-step sign-in is on" : "Two-step sign-in was turned off",
    lines: [
      v.enabled
        ? "Two-step sign-in is now on for your Smile702 account. You'll enter a code from your authenticator app each time you sign in."
        : "Two-step sign-in was turned off for your Smile702 account.",
      "If this wasn't you, contact us right away.",
    ],
  }),
  patient_request_received: (v) => ({
    subject: `Your Smile702 request ${s(v, "reference")}`,
    lines: [
      `We received your request (reference ${s(v, "reference")}). The practice you chose has been asked to contact you.`,
      "Use your private link to check its status, cancel it, or ask us to delete your information.",
    ],
    cta: { label: "View your request", url: s(v, "link") },
    sms: `Smile702: we got your request ${s(v, "reference")}. Status and options: ${s(v, "link")} Reply STOP to opt out.`,
    footer: PATIENT_FOOTER,
  }),
  patient_request_accepted: (v) => ({
    subject: `Update on your Smile702 request ${s(v, "reference")}`,
    lines: ["A practice accepted your request and will contact you to schedule.", "Your private link shows which practice and how to reach them."],
    cta: { label: "See the practice", url: s(v, "link") },
    sms: `Smile702: a practice accepted your request ${s(v, "reference")} and will contact you. Details: ${s(v, "link")}`,
    footer: PATIENT_FOOTER,
  }),
  patient_choose_next: (v) => ({
    subject: `Your Smile702 request ${s(v, "reference")} needs your choice`,
    lines: [
      "The practice you chose couldn't take your request.",
      "We have other matching practices. We won't share your information with any of them unless you choose one, so please open your private link to decide.",
    ],
    cta: { label: "Choose another practice", url: s(v, "link") },
    sms: `Smile702: the practice couldn't take request ${s(v, "reference")}. Choose another (we won't share until you do): ${s(v, "link")}`,
    footer: PATIENT_FOOTER,
  }),
  patient_no_match: (v) => ({
    subject: `Update on your Smile702 request ${s(v, "reference")}`,
    lines: ["Unfortunately, the practices we contacted couldn't take your request.", "You can start a new search at any time, or call us and we'll help."],
    cta: { label: "View your request", url: s(v, "link") },
    sms: `Smile702: no practice could take request ${s(v, "reference")}. Options: ${s(v, "link")}`,
    footer: PATIENT_FOOTER,
  }),
  privacy_request_received: (v) => ({
    subject: "We received your privacy request",
    lines: [
      "Thanks. We received your privacy request and will respond by " + s(v, "dueDate") + ".",
      "To protect you, we may contact you to confirm your identity before we share or delete anything.",
    ],
  }),
  admin_privacy_request: (v) => ({
    subject: "New privacy request (due " + s(v, "dueDate") + ")",
    lines: ["A new privacy request was submitted. It must be answered by " + s(v, "dueDate") + "."],
    cta: { label: "Open privacy requests", url: s(v, "link") },
  }),
  admin_contact_message: (v) => ({
    subject: "New contact form message",
    lines: ["Someone sent a message through the contact form."],
    cta: { label: "Read it", url: s(v, "link") },
  }),
};

export function hasSmsVersion(name: TemplateName) {
  return Boolean(TEMPLATES[name]({}).sms);
}

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function renderEmail(name: TemplateName, vars: Vars) {
  const r = TEMPLATES[name](vars);
  const text = [...r.lines, ...(r.cta ? [`${r.cta.label}: ${r.cta.url}`] : []), "", r.footer ?? "", "Smile702 · Las Vegas & Henderson, NV"].join("\n\n").trim();
  const html = `<!doctype html><html><body style="margin:0;background:#E8F2FA;font-family:Manrope,Segoe UI,Arial,sans-serif;color:#333B45">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:16px;padding:32px" cellpadding="0" cellspacing="0">
<tr><td style="font-size:22px;font-weight:800;color:#173B63;padding-bottom:16px">Smile<span style="color:#35AFA0">702</span></td></tr>
<tr><td style="font-size:20px;font-weight:700;color:#173B63;padding-bottom:12px">${esc(r.subject)}</td></tr>
${r.lines.map((l) => `<tr><td style="font-size:15px;line-height:1.6;padding-bottom:12px">${esc(l)}</td></tr>`).join("")}
${r.cta ? `<tr><td style="padding:12px 0 20px"><a href="${esc(r.cta.url)}" style="display:inline-block;background:#2678A9;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px">${esc(r.cta.label)}</a></td></tr>` : ""}
${r.footer ? `<tr><td style="font-size:12px;line-height:1.5;color:#6b7280;border-top:1px solid #e5e7eb;padding-top:16px">${esc(r.footer)}</td></tr>` : ""}
<tr><td style="font-size:12px;color:#6b7280;padding-top:8px">Smile702 · Las Vegas &amp; Henderson, NV</td></tr>
</table></td></tr></table></body></html>`;
  return { subject: r.subject, text, html };
}

export function renderSms(name: TemplateName, vars: Vars) {
  return TEMPLATES[name](vars).sms ?? null;
}

/** "jane@example.com" → "j•••@example.com"; "7025550123" → "•••-•••-0123". */
export function maskRecipient(r: string) {
  if (r.includes("@")) {
    const [user, domain] = r.split("@");
    return `${user.slice(0, 1)}•••@${domain}`;
  }
  return `•••-•••-${r.replace(/\D/g, "").slice(-4)}`;
}
