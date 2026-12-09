/**
 * DRAFT Dentist Participation Agreement. NOT LEGAL ADVICE and NOT APPROVED.
 * Requires review by a Nevada healthcare attorney before any practice signs up for real.
 * Bump the version whenever the text changes; each acceptance stores the version and text.
 */
export const DENTIST_AGREEMENT_VERSION = "2026-12-draft-1";

export const DENTIST_AGREEMENT_SECTIONS: { heading: string; body: string[] }[] = [
  {
    heading: "1. What Smile 702 does",
    body: [
      "Smile 702 is a free service that helps patients find participating dental practices. Smile 702 is not a dental provider and does not give dental advice.",
      "Patients choose which practice receives their request. Smile 702 does not promise any number of patients, appointments or results.",
    ],
  },
  {
    heading: "2. Membership fees",
    body: [
      "Practices may pay a flat monthly membership fee for listing and platform tools. The fee is the same no matter how many patients contact the practice, and it never depends on referrals, appointments, treatment or revenue.",
      "Smile 702 does not charge any per-referral, per-patient or success fee, and does not share in practice revenue. Patients are never charged.",
      "Paid membership does not change how the matching engine ranks practices. Practices shown to patients are disclosed as paying members.",
    ],
  },
  {
    heading: "3. Accurate information",
    body: [
      "The practice will keep its profile, licenses, services, insurance participation, hours and availability accurate and up to date.",
      "Smile 702 may verify licenses with the Nevada State Board of Dental Examiners and may pause or remove a listing if information can't be verified or is inaccurate.",
    ],
  },
  {
    heading: "4. Patient information",
    body: [
      "The practice will use patient information received through Smile 702 only to contact that patient about the care they requested, will keep it confidential and secure, and will follow all applicable privacy laws.",
      "The practice will not sell patient information or use it for unrelated marketing. Only authorized practice staff may access the dentist portal.",
    ],
  },
  {
    heading: "5. Responding to requests",
    body: [
      "The practice will accept or decline each request promptly. Requests that are not answered before their deadline expire.",
      "The practice sets its own monthly referral capacity and may pause new requests at any time.",
    ],
  },
  {
    heading: "6. Advertising rules",
    body: [
      "Profile content must be truthful and must not claim superiority over other dentists or use patient testimonials in a way that breaks Nevada dental advertising rules.",
    ],
  },
  {
    heading: "7. Ending participation",
    body: ["Either side may end participation with written notice. Billing terms will be set out in the membership plan the practice chooses."],
  },
];

export const ATTESTATION_TEXT =
  "I confirm that I am authorized to register this practice, that the dentist and license information I entered is accurate, and that the practice holds all licenses required to provide the listed services in Nevada.";

export const AGREEMENT_ACCEPT_TEXT = `I have read and agree to the Dentist Participation Agreement (draft ${DENTIST_AGREEMENT_VERSION}) and the Terms of Service.`;
