/**
 * DRAFT public legal documents. NOT LEGAL ADVICE and NOT APPROVED.
 * Every document here requires review by a Nevada attorney before launch.
 * Bump a document's version whenever its text changes.
 *
 * The privacy policy is written to cover the items Nevada's consumer health
 * data law asks a privacy policy to list (NRS 603A.495). Whether that law or
 * HIPAA applies to Smile 702 is a question for the attorney review.
 */
type Doc = { version: string; summary: string; sections: { heading: string; body: string[] }[] };

const CONTACT = "Contact us through the Your Privacy Choices page (/privacy/request), by phone at the number in the site footer, or by email.";

export const PRIVACY_POLICY: Doc = {
  version: "2026-12-draft-1",
  summary: "How Smile 702 collects, uses and shares information, including consumer health data, and the choices you have.",
  sections: [
    {
      heading: "1. Who we are",
      body: [
        "Smile 702 is a free service that helps people in Las Vegas and Henderson, Nevada find a participating dental practice. We are not a dental provider. Participating practices pay us a flat monthly membership fee that never depends on how many patients we connect with them. Patients never pay us.",
      ],
    },
    {
      heading: "2. Information we collect",
      body: [
        "Search information: the ZIP code, type of dental care, how soon you'd like to be seen, and your insurance preference. We use this to show matching practices. On its own it doesn't identify you.",
        "Contact information, only if you send a request: your name, phone number and/or email, and how you'd like to be contacted.",
        "Consumer health data: the type of dental care you're looking for and how urgent it is can reveal information about your health. We treat it as consumer health data.",
        "Consent records: what you agreed to, the exact wording, when, and a one-way hashed (scrambled) version of your internet address.",
        "Site usage: we count page views and searches with our own tools. We don't use cookies for this, we don't store internet addresses, and we don't use advertising pixels or third-party trackers.",
        "Practice and account information: for dental practices, business details, license information we verify with the Nevada State Board of Dental Examiners, and billing status from our payment processor.",
      ],
    },
    {
      heading: "3. Where it comes from",
      body: ["Directly from you, from the practices that receive your request (for example, whether they accepted it), and, for practices, from public license records."],
    },
    {
      heading: "4. How we use it",
      body: [
        "To show matching practices and send your request to the practice or practices you choose.",
        "To send you updates about your request and a private link to manage it.",
        "To keep the service secure, prevent abuse, keep required records and meet legal obligations.",
        "To produce statistics that don't identify anyone.",
        "We never sell your information, and we never use it for advertising.",
      ],
    },
    {
      heading: "5. Who we share it with",
      body: [
        "Dental practices you choose: your name, contact details and request details are shared only with the specific practices you agree to, at the time you agree. If a practice can't take your request, we ask you before sharing with any other practice.",
        "Service providers who process information for us under contract: our hosting and database providers, our email and text message providers, and our payment processor (for practices only). Messages we send never include details about your care.",
        "When required by law, or to protect someone's safety.",
      ],
    },
    {
      heading: "6. Your rights and choices",
      body: [
        "You can ask us to confirm whether we collect, share or sell your consumer health data, to give you a list of the practices and other third parties that received it, to stop sharing it (withdraw consent), or to delete it. You can also ask us to correct it.",
        "Use your private request link to cancel or delete right away, or make a request on the Your Privacy Choices page. We respond within 45 days (we may extend once by 45 more days and will tell you why) and delete within 30 days of confirming your identity. Requests are free.",
        "When you ask us to delete, we also ask the practices and service providers that received your information to delete it. Backup copies are overwritten on a rolling schedule.",
        "If we decline your request, you can appeal through the same page. We answer appeals within 45 days, and if we deny an appeal we'll tell you how to contact the Nevada Attorney General.",
        "We won't treat you differently for using any of these rights.",
      ],
    },
    {
      heading: "7. How long we keep it",
      body: [
        "Your name and contact details are deleted automatically 24 months after your request, or sooner if you ask. The anonymous parts of a request (ZIP code, type of care) stay for statistics.",
        "Consent records and security logs are kept as long as needed to show what was agreed and to protect the service.",
      ],
    },
    {
      heading: "8. Security",
      body: [
        "Connections to the site are encrypted, our database is encrypted at rest, access is limited to staff who need it, every view of patient contact details is logged, and staff accounts use two-step sign-in.",
      ],
    },
    {
      heading: "9. Location and geofencing",
      body: ["We only use the ZIP code you type in. We don't track your device's location, and we never use geofences around health care facilities."],
    },
    {
      heading: "10. Children",
      body: ["Requests must be made by someone 18 or older. A parent or guardian can make a request for a child."],
    },
    {
      heading: "11. Changes and contact",
      body: [
        "If we change this policy, we'll post the new version here with a new effective date. If a change would let us collect, use or share consumer health data in a new way, we'll ask for your consent first.",
        CONTACT,
      ],
    },
  ],
};

export const COOKIE_POLICY: Doc = {
  version: "2026-12-draft-1",
  summary: "The only cookie we set, and why we don't need a cookie banner.",
  sections: [
    {
      heading: "The short version",
      body: ["Patients and visitors get no cookies from us. We don't use advertising or analytics cookies, and there are no third-party trackers on this site."],
    },
    {
      heading: "Sign-in cookie (dentists and staff only)",
      body: [
        "When a dentist, practice team member or Smile 702 staff member signs in, we set one strictly necessary cookie that keeps them signed in. It can't be read by page scripts, it's only sent over secure connections, and it expires after 7 days (or 12 hours without activity).",
      ],
    },
    {
      heading: "Maps",
      body: [
        "Office maps on practice pages only load when you click \"Show map\". At that point Google Maps may set its own cookies under Google's privacy policy. We never send Google anything about you or your request.",
      ],
    },
    {
      heading: "Payments",
      body: ["Practices that pay online are taken to Stripe's checkout page, which uses its own cookies to prevent fraud."],
    },
  ],
};

export const PATIENT_CONSENT: Doc = {
  version: "2026-12-draft-2",
  summary: "What you agree to when you send a request, in plain language.",
  sections: [
    {
      heading: "Sharing with the practice you choose",
      body: [
        "When you send a request, you agree that Smile 702 may share your name, contact details and the request details you entered (ZIP code, type of care, timing and insurance preference) with the specific practice or practices named on the screen, so they can contact you about scheduling.",
        "We ask again, by name, before sharing with any other practice.",
      ],
    },
    {
      heading: "Messages from us",
      body: [
        "If you give an email, we send updates about your request and a private link. If you tick the text message box, we also text you (no more than 5 messages per request). Reply STOP to stop texts. Our messages never include details about your care.",
      ],
    },
    {
      heading: "You're in control",
      body: [
        "You're never obligated to book. You can cancel your request, stop sharing, or delete your information at any time with your private link or on the Your Privacy Choices page.",
        "Practices that already received your details keep their own records under their own privacy practices; when you delete, we ask them to delete what they received from us.",
      ],
    },
  ],
};

export const TERMS: Doc = {
  version: "2026-12-draft-1",
  summary: "The rules for using Smile 702.",
  sections: [
    {
      heading: "1. The service",
      body: [
        "Smile 702 helps you find participating dental practices in Las Vegas and Henderson. It's free for patients. We're not a dental provider, we don't give dental or medical advice, and we don't guarantee that a practice will accept your request, its availability, prices or the care you receive.",
        "For a medical emergency, call 911.",
      ],
    },
    {
      heading: "2. How practices are shown",
      body: [
        "Practices pay a flat monthly membership to participate. Matches are ranked by distance, the care you need, insurance fit, availability and how much of a practice's information we've verified. Paying more never makes a practice rank higher. Information we haven't verified is labeled.",
      ],
    },
    {
      heading: "3. Your responsibilities",
      body: ["Give accurate information, request care only for yourself or someone you're authorized to act for, and don't misuse the service (for example, automated requests or false requests)."],
    },
    {
      heading: "4. Limits",
      body: [
        "The service is provided as is. To the extent the law allows, Smile 702 isn't responsible for a practice's actions or the dental care it provides. Nothing in these terms limits rights you have under Nevada law that can't be waived.",
      ],
    },
    {
      heading: "5. Changes and contact",
      body: ["We may update these terms and will post the new version here. " + CONTACT],
    },
  ],
};
