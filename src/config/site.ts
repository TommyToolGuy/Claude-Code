/**
 * Brand and business settings in one place.
 * The brand name is not final ("Smile 702" is the working name), so change it
 * here and it updates across the whole site.
 */
export const siteConfig = {
  name: "Smile 702",
  shortName: "Smile702",
  tagline: "Las Vegas dentists, matched to you",
  description:
    "A free service that helps people in Las Vegas and Henderson find a participating local dentist that fits their needs, location and insurance.",
  // Fictional placeholder contact details (555 numbers are reserved for fiction).
  phone: "(702) 555-0142",
  phoneHref: "tel:+17025550142",
  email: "hello@example.com",
  hours: "Mon to Fri, 8 AM to 6 PM Pacific",
  serviceArea: ["Las Vegas", "Henderson"],
  /**
   * Plain-language disclosure required because practices pay to participate.
   * Keep this visible anywhere practices are presented to patients.
   */
  paidDisclosure:
    "Participating dental practices pay a flat monthly membership fee to be part of our network. That fee never depends on how many patients we connect them with, and patients never pay us anything. Some practices also pay a flat monthly fee for a Featured or Sponsored spot, which is always labeled and never changes matching or the order of search results.",
  medicalDisclaimer:
    "We are not a dental practice and do not provide dental care or medical advice. Care decisions are between you and your dentist. If you have a medical emergency, call 911.",
} as const;

export type NavItem = { label: string; href: string };

export const mainNav: NavItem[] = [
  { label: "How It Works", href: "/how-it-works" },
  { label: "Find a Dentist", href: "/find-a-dentist" },
  { label: "Dental Services", href: "/#services" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export const footerNav: { heading: string; links: NavItem[] }[] = [
  {
    heading: "Patients",
    links: [
      { label: "Find a Dentist", href: "/find-a-dentist" },
      { label: "Browse Dentists", href: "/dentists" },
      { label: "How It Works", href: "/how-it-works" },
      { label: "Dental Services", href: "/#services" },
      { label: "Questions & Answers", href: "/how-it-works#faq" },
    ],
  },
  {
    heading: "Dentists",
    links: [
      { label: "Join the Network", href: "/for-dentists" },
      { label: "Membership Plans", href: "/for-dentists#plans" },
      { label: "Dentist Login", href: "/login" },
    ],
  },
  {
    heading: "Company",
    links: [
      { label: "About Us", href: "/about" },
      { label: "Contact", href: "/contact" },
      { label: "Your Privacy Choices", href: "/privacy/request" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { label: "Privacy Policy", href: "/legal/privacy" },
      { label: "Terms of Service", href: "/legal/terms" },
      { label: "Cookie Policy", href: "/legal/cookies" },
      { label: "Patient Consent", href: "/legal/patient-consent" },
      { label: "Dentist Agreement", href: "/legal/dentist-agreement" },
    ],
  },
];
