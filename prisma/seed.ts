/**
 * Development seed data.
 *
 * EVERYTHING HERE IS FICTIONAL. Practice names, people, addresses and phone
 * numbers are invented for testing, flagged with isSampleData = true, and shown
 * on the site with a "Fictional sample practice" label. Phone numbers use the
 * 555-01xx range reserved for fiction. No reviews are seeded, because the
 * platform must never show invented reviews.
 *
 * Run with: npm run db:seed   (safe to run more than once)
 */
import "dotenv/config";
import { hashPassword } from "../src/server/auth/password";
import { CONSENT_VERSION, TERMS_CONSENT_TEXT, contactConsentText, shareConsentText } from "../src/content/consent";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  AvailabilityStatus,
  InsurancePlanType,
  PracticeStatus,
  PrismaClient,
  VerificationStatus,
} from "../src/generated/prisma/client";
import { serviceCatalog } from "../src/content/service-catalog";
import zipData from "./data/nv-zip-centroids.json";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

// Cities in the launch market. Other Nevada ZIPs are loaded but not in an active service area.
const LAUNCH_CITIES = new Set(["Las Vegas", "Henderson", "North Las Vegas"]);

const insurancePlans: { slug: string; carrier: string; name: string; planType: InsurancePlanType; isActive?: boolean }[] = [
  { slug: "delta-dental-ppo", carrier: "Delta Dental", name: "Delta Dental PPO", planType: "PPO" },
  { slug: "delta-dental-premier", carrier: "Delta Dental", name: "Delta Dental Premier", planType: "PPO" },
  { slug: "metlife-pdp", carrier: "MetLife", name: "MetLife PDP", planType: "PPO" },
  { slug: "cigna-dental-ppo", carrier: "Cigna", name: "Cigna Dental PPO", planType: "PPO" },
  { slug: "aetna-dental-ppo", carrier: "Aetna", name: "Aetna Dental PPO", planType: "PPO" },
  { slug: "guardian-dental", carrier: "Guardian", name: "Guardian Dental PPO", planType: "PPO" },
  { slug: "united-concordia", carrier: "United Concordia", name: "United Concordia PPO", planType: "PPO" },
  { slug: "uhc-dental", carrier: "UnitedHealthcare", name: "UnitedHealthcare Dental PPO", planType: "PPO" },
  { slug: "humana-dental", carrier: "Humana", name: "Humana Dental PPO", planType: "PPO" },
  { slug: "cigna-dhmo", carrier: "Cigna", name: "Cigna Dental Care DHMO", planType: "DHMO" },
  { slug: "medicare-advantage-dental", carrier: "Various", name: "Medicare Advantage dental benefits", planType: "MEDICARE_ADVANTAGE" },
  // Inactive until the legal review of government-program referrals is done (see legal brief).
  { slug: "nevada-medicaid", carrier: "Nevada Medicaid", name: "Nevada Medicaid (dental)", planType: "MEDICAID", isActive: false },
];

const subscriptionPlans = [
  {
    code: "starter",
    name: "Starter",
    monthlyPriceCents: 9900,
    sortOrder: 1,
    description: "A complete practice profile and access to patient requests.",
    features: ["Full practice profile", "One office location", "Online referral inbox", "Monthly activity summary"],
  },
  {
    code: "growth",
    name: "Growth",
    monthlyPriceCents: 19900,
    sortOrder: 2,
    description: "More locations and richer profile content.",
    features: ["Everything in Starter", "Up to 3 office locations", "Photo gallery", "Team and provider bios", "Priority support"],
  },
  {
    code: "professional",
    name: "Professional",
    monthlyPriceCents: 34900,
    sortOrder: 3,
    description: "For multi-provider practices that want the full toolkit.",
    features: ["Everything in Growth", "Unlimited office locations", "Staff accounts", "Detailed reporting", "Dedicated account contact"],
  },
  {
    code: "enterprise",
    name: "Enterprise",
    monthlyPriceCents: null,
    sortOrder: 4,
    description: "Custom setup for dental groups and DSOs.",
    features: ["Everything in Professional", "Group-level dashboard", "Custom onboarding"],
  },
];

type SamplePractice = {
  slug: string;
  name: string;
  zip: string;
  street: string;
  description: string;
  services: string[];
  insurance: string[];
  insuranceVerified?: boolean;
  status?: PracticeStatus;
  verification: VerificationStatus;
  availability: AvailabilityStatus;
  emergency?: boolean | null;
  selfPay?: boolean | null;
  membershipPlan?: boolean | null;
  languages?: string[];
  hours?: "standard" | "extended" | "saturday" | null;
  providers: { name: string; credentials: string; specialty?: string }[];
  extraLocation?: { name: string; zip: string; street: string };
  featured?: boolean; // sample paid Featured spot (labeled on the site)
};

const HOURS = {
  standard: { mon: [["08:00", "17:00"]], tue: [["08:00", "17:00"]], wed: [["08:00", "17:00"]], thu: [["08:00", "17:00"]], fri: [["08:00", "14:00"]], sat: [], sun: [] },
  extended: { mon: [["07:00", "19:00"]], tue: [["07:00", "19:00"]], wed: [["07:00", "19:00"]], thu: [["07:00", "19:00"]], fri: [["07:00", "17:00"]], sat: [], sun: [] },
  saturday: { mon: [], tue: [["09:00", "18:00"]], wed: [["09:00", "18:00"]], thu: [["09:00", "18:00"]], fri: [["09:00", "18:00"]], sat: [["08:00", "14:00"]], sun: [] },
};

const practices: SamplePractice[] = [
  {
    slug: "juniper-ridge-family-dental",
    featured: true,
    name: "Juniper Ridge Family Dental",
    zip: "89135",
    street: "1010 Sample Canyon Way, Suite 100",
    description: "A fictional family practice used to test the platform. Imagine a calm, modern office focused on preventive care for kids and adults alike.",
    services: ["general", "cosmetic", "pediatric"],
    insurance: ["delta-dental-ppo", "metlife-pdp", "cigna-dental-ppo", "guardian-dental"],
    insuranceVerified: true,
    verification: "VERIFIED",
    availability: "ACCEPTING_NEW_PATIENTS",
    emergency: false,
    selfPay: true,
    membershipPlan: true,
    languages: ["English", "Spanish"],
    hours: "standard",
    providers: [{ name: "Dr. Avery Sample", credentials: "DDS" }, { name: "Dr. Jordan Placeholder", credentials: "DMD" }],
  },
  {
    slug: "copper-mesa-dental-studio",
    name: "Copper Mesa Dental Studio",
    zip: "89052",
    street: "2020 Example Parkway, Suite 210",
    description: "Fictional sample practice. Cosmetic and implant focus, with sedation options for anxious patients.",
    services: ["general", "cosmetic", "implants", "oral-surgery"],
    insurance: ["delta-dental-ppo", "aetna-dental-ppo", "uhc-dental"],
    insuranceVerified: true,
    verification: "VERIFIED",
    availability: "ACCEPTING_NEW_PATIENTS",
    emergency: true,
    selfPay: true,
    membershipPlan: false,
    languages: ["English"],
    hours: "extended",
    providers: [{ name: "Dr. Riley Testcase", credentials: "DDS", specialty: "Implant dentistry" }],
    extraLocation: { name: "Green Valley office", zip: "89014", street: "2021 Demo Drive" },
  },
  {
    slug: "sunrise-peak-pediatric-dentistry",
    name: "Sunrise Peak Pediatric Dentistry",
    zip: "89110",
    street: "3030 Mockup Avenue",
    description: "Fictional sample practice. A kid-first office with a playful waiting room and gentle care for babies through teens.",
    services: ["pediatric", "orthodontics"],
    insurance: ["delta-dental-ppo", "cigna-dental-ppo", "uhc-dental", "humana-dental"],
    insuranceVerified: false,
    verification: "VERIFIED",
    availability: "LIMITED",
    emergency: false,
    selfPay: true,
    languages: ["English", "Spanish", "Tagalog"],
    hours: "saturday",
    providers: [{ name: "Dr. Casey Example", credentials: "DDS", specialty: "Pediatric dentistry" }],
  },
  {
    slug: "red-rock-root-canal-specialists",
    name: "Red Rock Root Canal Specialists",
    zip: "89117",
    street: "4040 Fictional Boulevard, Suite 4",
    description: "Fictional sample practice. Endodontic specialists focused on saving natural teeth.",
    services: ["endodontics", "emergency"],
    insurance: ["delta-dental-ppo", "delta-dental-premier", "metlife-pdp", "guardian-dental", "united-concordia"],
    insuranceVerified: true,
    verification: "VERIFIED",
    availability: "ACCEPTING_NEW_PATIENTS",
    emergency: true,
    selfPay: true,
    hours: "standard",
    providers: [{ name: "Dr. Morgan Demo", credentials: "DMD", specialty: "Endodontics" }],
  },
  {
    slug: "neon-valley-orthodontics",
    featured: true,
    name: "Neon Valley Orthodontics",
    zip: "89148",
    street: "5050 Testing Lane",
    description: "Fictional sample practice. Braces and clear aligners for teens and adults.",
    services: ["orthodontics"],
    insurance: ["delta-dental-ppo", "cigna-dental-ppo", "aetna-dental-ppo"],
    verification: "VERIFIED",
    availability: "ACCEPTING_NEW_PATIENTS",
    emergency: false,
    selfPay: true,
    languages: ["English", "Spanish"],
    hours: "saturday",
    providers: [{ name: "Dr. Quinn Sample", credentials: "DDS, MS", specialty: "Orthodontics" }],
  },
  {
    slug: "desert-willow-gum-and-implant-center",
    featured: true,
    name: "Desert Willow Gum & Implant Center",
    zip: "89123",
    street: "6060 Placeholder Road, Suite 300",
    description: "Fictional sample practice. Periodontal care, gum health and implant placement.",
    services: ["periodontics", "implants"],
    insurance: ["metlife-pdp", "guardian-dental", "humana-dental"],
    insuranceVerified: true,
    verification: "VERIFIED",
    availability: "ACCEPTING_NEW_PATIENTS",
    emergency: null,
    selfPay: true,
    hours: "standard",
    providers: [{ name: "Dr. Taylor Mock", credentials: "DDS", specialty: "Periodontics" }],
  },
  {
    slug: "strip-side-urgent-dental",
    featured: true,
    name: "Stripside Urgent Dental",
    zip: "89109",
    street: "7070 Example Street",
    description: "Fictional sample practice. Walk-in friendly urgent dental care for toothaches and broken teeth.",
    services: ["emergency", "general", "endodontics"],
    insurance: ["delta-dental-ppo", "uhc-dental", "aetna-dental-ppo", "cigna-dental-ppo"],
    verification: "VERIFIED",
    availability: "ACCEPTING_NEW_PATIENTS",
    emergency: true,
    selfPay: true,
    membershipPlan: false,
    languages: ["English", "Spanish"],
    hours: "extended",
    providers: [{ name: "Dr. Jamie Fixture", credentials: "DMD" }, { name: "Dr. Robin Stub", credentials: "DDS" }],
  },
  {
    slug: "centennial-hills-dental-care",
    name: "Centennial Hills Dental Care",
    zip: "89149",
    street: "8080 Sampleview Drive",
    description: "Fictional sample practice. General and cosmetic dentistry in the northwest valley.",
    services: ["general", "cosmetic"],
    insurance: ["delta-dental-ppo", "metlife-pdp"],
    verification: "PENDING",
    status: "PENDING_REVIEW",
    availability: "UNKNOWN",
    emergency: null,
    selfPay: null,
    hours: null,
    providers: [{ name: "Dr. Drew Example", credentials: "DDS" }],
  },
  {
    slug: "lake-mead-oral-surgery",
    name: "Lake Mead Oral Surgery",
    zip: "89015",
    street: "9090 Imaginary Court",
    description: "Fictional sample practice. Wisdom teeth, extractions and surgical implant placement.",
    services: ["oral-surgery", "implants"],
    insurance: ["delta-dental-ppo", "cigna-dental-ppo", "aetna-dental-ppo", "uhc-dental", "guardian-dental"],
    insuranceVerified: true,
    verification: "VERIFIED",
    availability: "LIMITED",
    emergency: true,
    selfPay: true,
    hours: "standard",
    providers: [{ name: "Dr. Sam Prototype", credentials: "DMD, MD", specialty: "Oral & maxillofacial surgery" }],
  },
  {
    slug: "aliante-smile-house",
    name: "Aliante Smile House",
    zip: "89084",
    street: "1111 Demo Way",
    description: "Fictional sample practice. Family and cosmetic dentistry in North Las Vegas.",
    services: ["general", "cosmetic", "pediatric", "orthodontics"],
    insurance: ["delta-dental-ppo", "metlife-pdp", "cigna-dhmo", "humana-dental"],
    verification: "UNVERIFIED",
    status: "ACTIVE",
    availability: "ACCEPTING_NEW_PATIENTS",
    emergency: false,
    selfPay: true,
    membershipPlan: true,
    languages: ["English", "Spanish"],
    hours: "saturday",
    providers: [{ name: "Dr. Alex Specimen", credentials: "DDS" }],
  },
  {
    slug: "spring-valley-dental-group",
    name: "Spring Valley Dental Group",
    zip: "89103",
    street: "1212 Testbed Avenue, Suite 12",
    description: "Fictional sample practice. A multi-provider general practice with evening hours.",
    services: ["general", "emergency", "periodontics", "endodontics"],
    insurance: ["delta-dental-ppo", "delta-dental-premier", "metlife-pdp", "aetna-dental-ppo", "united-concordia", "medicare-advantage-dental"],
    insuranceVerified: true,
    verification: "VERIFIED",
    availability: "ACCEPTING_NEW_PATIENTS",
    emergency: true,
    selfPay: true,
    membershipPlan: true,
    languages: ["English", "Spanish", "Korean"],
    hours: "extended",
    providers: [
      { name: "Dr. Kai Sample", credentials: "DDS" },
      { name: "Dr. Noor Example", credentials: "DMD" },
      { name: "Dr. Reese Mockup", credentials: "DDS", specialty: "Periodontics" },
    ],
  },
  {
    slug: "inspirada-kids-dental",
    name: "Inspirada Kids Dental",
    zip: "89044",
    street: "1313 Example Loop",
    description: "Fictional sample practice. Pediatric dentistry in south Henderson.",
    services: ["pediatric"],
    insurance: ["delta-dental-ppo", "cigna-dental-ppo"],
    verification: "VERIFIED",
    status: "PAUSED",
    availability: "NOT_ACCEPTING",
    emergency: false,
    selfPay: true,
    hours: "standard",
    providers: [{ name: "Dr. Parker Placeholder", credentials: "DDS", specialty: "Pediatric dentistry" }],
  },
];

/** Deterministic small offset (≈ up to 1 mile) so sample offices don't sit exactly on the ZIP centroid. */
function jitter(seed: string, scale = 0.012) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return ((h % 1000) / 1000 - 0.5) * scale;
}

async function main() {
  // Two modes:
  // - Reference data only (services, insurance plan names, ZIP codes, membership plans,
  //   matching rules). Used for production: SEED_MODE=reference (npm run db:seed:prod).
  //   It is also the default for any database that isn't on this computer, unless
  //   SEED_SAMPLE_DATA=1 is set (e.g. a private staging demo).
  // - Reference data plus fictional sample practices, sample sign-ins and sample
  //   referrals. The default for a database on this computer.
  const localDb = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "");
  const referenceOnly = process.env.SEED_MODE === "reference" || (!localDb && process.env.SEED_SAMPLE_DATA !== "1");
  if (referenceOnly) console.log("Reference data only (no sample practices or sign-ins).");

  console.log("Seeding services…");
  for (const [i, s] of serviceCatalog.entries()) {
    await db.service.upsert({
      where: { slug: s.slug },
      update: { name: s.name, description: s.summary, sortOrder: i },
      create: { slug: s.slug, name: s.name, description: s.summary, sortOrder: i },
    });
  }

  console.log("Seeding insurance plans…");
  for (const p of insurancePlans) {
    await db.insurancePlan.upsert({
      where: { slug: p.slug },
      // In reference mode an existing plan is left alone, so an admin's on/off choice isn't undone.
      update: referenceOnly ? {} : { carrier: p.carrier, name: p.name, planType: p.planType, isActive: p.isActive ?? true },
      create: { ...p, isActive: p.isActive ?? true },
    });
  }

  console.log("Seeding service area and ZIP codes…");
  const area = await db.serviceArea.upsert({
    where: { slug: "las-vegas-valley" },
    update: { isActive: true },
    create: { slug: "las-vegas-valley", name: "Las Vegas Valley", state: "NV", isActive: true },
  });
  const zipRows = (zipData as { zips: { zip: string; city: string; state: string; lat: number; lng: number }[] }).zips;
  for (const z of zipRows) {
    const serviceAreaId = LAUNCH_CITIES.has(z.city) ? area.id : null;
    await db.zipCode.upsert({
      where: { zip: z.zip },
      update: { city: z.city, latitude: z.lat, longitude: z.lng, serviceAreaId },
      create: { zip: z.zip, city: z.city, state: z.state, latitude: z.lat, longitude: z.lng, serviceAreaId },
    });
  }

  console.log("Seeding subscription plans (test prices; Stripe not connected)…");
  for (const p of subscriptionPlans) {
    // In reference mode, prices an admin has changed are kept.
    await db.subscriptionPlan.upsert({ where: { code: p.code }, update: referenceOnly ? {} : p, create: p });
  }

  console.log("Seeding matching rules…");
  await db.matchingConfig.upsert({
    where: { version: 1 },
    update: {},
    create: {
      version: 1,
      isActive: true,
      weights: { proximity: 30, specialty: 30, insurance: 20, availability: 10, network: 10 },
      maxDistanceMiles: 25,
      offerExpiryHours: 48,
      notes: "Initial weights from the project spec.",
    },
  });

  // Sign-in accounts. Default passwords are used ONLY against a database on this
  // computer. For a hosted database, set SEED_ADMIN_PASSWORD / SEED_DENTIST_PASSWORD,
  // otherwise the accounts are created without a password (they can't sign in).
  if (referenceOnly) {
    console.log("Done. Create the first owner admin with: npm run admin:create-owner");
    return;
  }

  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? (localDb ? "Smile702-admin-dev!" : null);
  const dentistPassword = process.env.SEED_DENTIST_PASSWORD ?? (localDb ? "Smile702-dentist-dev!" : null);
  // Local development only: clear rate-limit counters so repeated test runs start fresh.
  if (localDb) await db.rateLimit.deleteMany();

  async function upsertLogin(
    email: string,
    role: "ADMIN" | "DENTIST",
    firstName: string,
    lastName: string,
    password: string | null,
    adminRole?: "OWNER" | "OPERATIONS" | "ANALYST",
  ) {
    const user = await db.user.upsert({
      where: { email },
      update: adminRole ? { adminRole } : {},
      create: { email, role, firstName, lastName, adminRole },
    });
    if (password) {
      const passwordHash = await hashPassword(password);
      await db.userCredential.upsert({
        where: { userId: user.id },
        // Re-seeding resets sample logins, including two-step sign-in (set up again at first sign-in).
        update: { passwordHash, failedLoginCount: 0, lockedUntil: null, totpSecretEnc: null, totpPendingEnc: null, totpEnabledAt: null, totpLastStep: null },
        create: { userId: user.id, passwordHash },
      });
    }
    return user;
  }

  console.log("Seeding fictional admin user…");
  await upsertLogin("admin@example.com", "ADMIN", "Sample", "Admin", adminPassword, "OWNER");
  await upsertLogin("analyst@example.com", "ADMIN", "Sample", "Analyst", adminPassword, "ANALYST");
  await upsertLogin("operations@example.com", "ADMIN", "Sample", "Operations", adminPassword, "OPERATIONS");

  console.log("Seeding fictional sample practices…");
  const services = new Map((await db.service.findMany()).map((s) => [s.slug, s.id]));
  const plans = new Map((await db.insurancePlan.findMany()).map((p) => [p.slug, p.id]));
  const zips = new Map(zipRows.map((z) => [z.zip, z]));
  const starter = await db.subscriptionPlan.findUniqueOrThrow({ where: { code: "growth" } });
  const now = new Date();

  // Clear test referrals that point at sample practices so they can be re-created.
  // Only touches data linked to isSampleData practices.
  const testReferrals = await db.referral.findMany({
    where: { matches: { some: { dentist: { isSampleData: true } } } },
    select: { id: true, patientId: true },
  });
  if (testReferrals.length) {
    const patientIds = testReferrals.map((r) => r.patientId).filter((id): id is string => Boolean(id));
    await db.auditLog.deleteMany({ where: { entityType: "referral", entityId: { in: testReferrals.map((r) => r.id) } } });
    await db.referral.deleteMany({ where: { id: { in: testReferrals.map((r) => r.id) } } });
    await db.patient.deleteMany({ where: { id: { in: patientIds } } });
    console.log(`  cleared ${testReferrals.length} test referrals`);
  }

  for (const [i, p] of practices.entries()) {
    const phone = `(702) 555-01${String(10 + i).padStart(2, "0")}`;
    const verified = p.verification === "VERIFIED";
    // Re-create each sample practice so the seed can be re-run safely.
    await db.dentist.deleteMany({ where: { slug: p.slug, isSampleData: true } });

    const locations = [{ name: null as string | null, zip: p.zip, street: p.street, isPrimary: true }];
    if (p.extraLocation) locations.push({ ...p.extraLocation, isPrimary: false });

    const dentist = await db.dentist.create({
      data: {
        slug: p.slug,
        practiceName: p.name,
        description: p.description,
        phone,
        email: `${p.slug.split("-")[0]}@example.com`,
        website: null,
        status: p.status ?? "ACTIVE",
        verificationStatus: p.verification,
        verifiedAt: verified ? now : null,
        verificationNotes: verified ? "SAMPLE DATA: not a real verification." : null,
        acceptsSelfPay: p.selfPay ?? null,
        offersMembershipPlan: p.membershipPlan ?? null,
        languages: p.languages ?? [],
        monthlyReferralCapacity: 20,
        featuredSince: p.featured ? now : null,
        featuredUntil: p.featured ? new Date(now.getTime() + 90 * 86_400_000) : null,
        isSampleData: true,
        providers: {
          create: p.providers.map((pr) => ({
            fullName: pr.name,
            credentials: pr.credentials,
            specialty: pr.specialty,
            verificationStatus: p.verification,
            verifiedAt: verified ? now : null,
            verificationSource: verified ? "Sample data (fictional; no real license lookup)" : null,
          })),
        },
        locations: {
          create: locations.map((l) => {
            const z = zips.get(l.zip)!;
            return {
              name: l.name,
              addressLine1: l.street,
              city: z.city,
              state: "NV",
              zip: l.zip,
              latitude: z.lat + jitter(p.slug + l.zip),
              longitude: z.lng + jitter(l.zip + p.slug),
              geocodeSource: "zip_centroid_sample",
              phone,
              hours: p.hours ? HOURS[p.hours] : undefined,
              hoursConfirmedAt: p.hours ? now : null,
              availability: p.availability,
              availabilityConfirmedAt: p.availability === "UNKNOWN" ? null : now,
              offersEmergencyVisits: p.emergency ?? null,
              isPrimary: l.isPrimary,
            };
          }),
        },
        services: {
          create: p.services.map((slug) => ({ serviceId: services.get(slug)!, confirmedAt: verified ? now : null })),
        },
        insurance: {
          create: p.insurance.map((slug) => ({
            insurancePlanId: plans.get(slug)!,
            verificationStatus: p.insuranceVerified ? "VERIFIED" : "UNVERIFIED",
            confirmedAt: p.insuranceVerified ? now : null,
          })),
        },
        subscriptions:
          p.status === undefined || p.status === "ACTIVE"
            ? { create: { planId: starter.id, status: "ACTIVE", currentPeriodStart: now, source: "manual", notes: "Sample data" } }
            : undefined,
      },
    });
    console.log(`  ✓ ${dentist.practiceName}`);
  }

  console.log("Seeding demo dentist login and sample referrals…");
  const demoUser = await upsertLogin("dentist@example.com", "DENTIST", "Sample", "Dentist", dentistPassword);
  const demo = await db.dentist.findUniqueOrThrow({
    where: { slug: "juniper-ridge-family-dental" },
    include: { locations: { where: { isPrimary: true } } },
  });
  await db.practiceMember.create({ data: { dentistId: demo.id, userId: demoUser.id, role: "OWNER" } });
  const reviewUser = await upsertLogin("pending@example.com", "DENTIST", "Sample", "Applicant", dentistPassword);
  const pending = await db.dentist.findUniqueOrThrow({ where: { slug: "centennial-hills-dental-care" } });
  await db.practiceMember.create({ data: { dentistId: pending.id, userId: reviewUser.id, role: "OWNER" } });
  await db.dentist.update({ where: { id: pending.id }, data: { verificationSubmittedAt: now } });

  const svc = (slug: string) => services.get(slug)!;
  const sampleRequests = [
    { ref: "S7-SAMPLE2A", first: "Sample", last: "Patient A", phone: "(702) 555-0181", contact: "phone" as const, service: "general", urgency: "THIS_WEEK" as const, pay: "INSURANCE" as const, plan: "delta-dental-ppo", zip: "89123", status: "OFFERED" as const, hoursAgo: 3 },
    { ref: "S7-SAMPLE3B", first: "Sample", last: "Patient B", phone: "(702) 555-0182", contact: "sms" as const, service: "emergency", urgency: "EMERGENCY" as const, pay: "SELF_PAY" as const, plan: null, zip: "89120", status: "ACCEPTED" as const, hoursAgo: 30 },
    { ref: "S7-SAMPLE4C", first: "Sample", last: "Patient C", phone: "(702) 555-0183", contact: "email" as const, service: "general", urgency: "FLEXIBLE" as const, pay: "NOT_SURE" as const, plan: null, zip: "89074", status: "DECLINED" as const, hoursAgo: 80 },
  ];
  for (const r of sampleRequests) {
    const at = new Date(now.getTime() - r.hoursAgo * 3_600_000);
    const z = zips.get(r.zip)!;
    const patient = await db.patient.create({
      data: {
        firstName: r.first,
        lastName: r.last,
        email: `${r.last.toLowerCase().replace(/\s+/g, "-")}@example.com`,
        phone: r.phone,
        preferredContact: r.contact,
        zip: r.zip,
        dataRetentionUntil: new Date(now.getTime() + 730 * 86_400_000),
      },
    });
    const referral = await db.referral.create({
      data: {
        reference: r.ref,
        patientId: patient.id,
        zip: r.zip,
        latitude: z.lat,
        longitude: z.lng,
        serviceId: svc(r.service),
        urgency: r.urgency,
        paymentPreference: r.pay,
        insurancePlanId: r.plan ? plans.get(r.plan) : null,
        mode: "EXCLUSIVE",
        status: r.status === "OFFERED" ? "SENT_TO_PRACTICE" : r.status === "ACCEPTED" ? "ACCEPTED" : "DECLINED_ALL",
        submittedAt: at,
        source: "sample",
      },
    });
    const match = await db.referralMatch.create({
      data: {
        referralId: referral.id,
        dentistId: demo.id,
        locationId: demo.locations[0].id,
        rank: 1,
        score: 82,
        scoreBreakdown: { note: "sample data" },
        distanceMiles: 3.2,
        status: r.status,
        offeredAt: at,
        expiresAt: new Date(at.getTime() + 48 * 3_600_000),
        respondedAt: r.status === "OFFERED" ? null : new Date(at.getTime() + 2 * 3_600_000),
        declineReason: r.status === "DECLINED" ? "No appointments in the requested time frame" : null,
        outcome: r.status === "ACCEPTED" ? "CONTACTED" : null,
        outcomeUpdatedAt: r.status === "ACCEPTED" ? new Date(at.getTime() + 3 * 3_600_000) : null,
      },
    });
    const consent = { patientId: patient.id, referralId: referral.id, granted: true, version: CONSENT_VERSION, grantedAt: at };
    await db.consentRecord.createMany({
      data: [
        { ...consent, type: "TERMS_OF_SERVICE", textSnapshot: TERMS_CONSENT_TEXT },
        { ...consent, dentistId: demo.id, type: "SHARE_WITH_PRACTICE", textSnapshot: shareConsentText([demo.practiceName]) },
        { ...consent, type: r.contact === "sms" ? "CONTACT_BY_SMS" : r.contact === "email" ? "CONTACT_BY_EMAIL" : "CONTACT_BY_PHONE", textSnapshot: contactConsentText(r.contact) },
      ],
    });
    await db.referralEvent.createMany({
      data: [
        { referralId: referral.id, type: "submitted", createdAt: at, data: { sample: true } },
        { referralId: referral.id, matchId: match.id, type: "offered", createdAt: at },
        ...(r.status === "OFFERED" ? [] : [{ referralId: referral.id, matchId: match.id, type: r.status === "ACCEPTED" ? "accepted" : "declined", createdAt: new Date(at.getTime() + 2 * 3_600_000) }]),
      ],
    });
  }

  if (adminPassword && dentistPassword && localDb && !process.env.SEED_ADMIN_PASSWORD) {
    console.log("\n  Local sign-ins (development only):");
    console.log("    admin@example.com    / Smile702-admin-dev!     (owner: full access)");
    console.log("    analyst@example.com  / Smile702-admin-dev!     (analyst: reports only, no patient details)");
    console.log("    operations@example.com / Smile702-admin-dev!   (operations: practices, referrals, privacy requests)");
    console.log("    dentist@example.com  / Smile702-dentist-dev!   (Juniper Ridge Family Dental)");
    console.log("    pending@example.com  / Smile702-dentist-dev!   (Centennial Hills, waiting for review)\n");
  } else if (!adminPassword || !dentistPassword) {
    console.log("\n  Sign-in accounts were created WITHOUT passwords (hosted database).");
    console.log("  Set SEED_ADMIN_PASSWORD and SEED_DENTIST_PASSWORD and re-run the seed to enable them.\n");
  }

  console.log("Done. All practice data is fictional.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
