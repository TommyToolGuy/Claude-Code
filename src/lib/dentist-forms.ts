import { z } from "zod";

/** Validation for the dentist registration and portal forms (checked again on the server). */

const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, ""))
  .refine((v) => /^\d{10}$/.test(v), "Enter a 10-digit phone number, like (702) 555-0100.")
  .transform((v) => `(${v.slice(0, 3)}) ${v.slice(3, 6)}-${v.slice(6)}`);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .optional()
    .transform((v) => (v ? v : null));

const website = z
  .string()
  .trim()
  .max(200)
  .optional()
  .transform((v) => (v ? (/^https?:\/\//i.test(v) ? v : `https://${v}`) : null))
  .refine((v) => {
    if (!v) return true;
    try {
      const u = new URL(v);
      return (u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes(".");
    } catch {
      return false;
    }
  }, "Enter a web address like www.yourpractice.com.");

export const CREDENTIAL_OPTIONS = ["DDS", "DMD"] as const;

export const licenseNumber = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9-]{2,20}$/, "Enter the license number exactly as it appears on your Nevada license.");

export const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters.")
  .max(128, "Use 128 characters or fewer.")
  .refine((v) => /[A-Za-z]/.test(v) && /[0-9\W_]/.test(v), "Mix letters with at least one number or symbol.");

const zip = z.string().trim().regex(/^\d{5}$/, "ZIP codes are 5 digits.");
const name = (label: string) => z.string().trim().min(1, `Enter ${label}.`).max(80);

export const addressFields = {
  addressLine1: z.string().trim().min(3, "Enter the street address.").max(120),
  addressLine2: optionalText(60),
  city: z.string().trim().min(2, "Enter the city.").max(60),
  zip,
};

export const registrationSchema = z
  .object({
    practiceName: z.string().trim().min(2, "Enter the practice name.").max(120),
    practicePhone: phone,
    website,
    ...addressFields,
    dentistName: z.string().trim().min(3, "Enter the dentist's full name.").max(100),
    credentials: z.enum(CREDENTIAL_OPTIONS, { message: "Choose DDS or DMD." }),
    licenseNumber,
    services: z.array(z.string().regex(/^[a-z0-9-]{1,80}$/)).min(1, "Choose at least one service you offer."),
    firstName: name("your first name"),
    lastName: name("your last name"),
    email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(254),
    password: passwordSchema,
    confirmPassword: z.string(),
    agreeAgreement: z.literal("on", { message: "Please review and accept the agreement to continue." }),
    attest: z.literal("on", { message: "Please confirm this statement to continue." }),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "The passwords don't match." });

export const profileSchema = z.object({
  practiceName: z.string().trim().min(2, "Enter the practice name.").max(120),
  description: optionalText(1500),
  phone,
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => !v || z.email().safeParse(v).success, "Enter a valid email address."),
  website,
  languages: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((v) =>
      (v ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 12),
    ),
  acceptsSelfPay: z.enum(["yes", "no", "unknown"]),
  offersMembershipPlan: z.enum(["yes", "no", "unknown"]),
  monthlyReferralCapacity: z.coerce
    .number({ message: "Enter a number." })
    .int("Enter a whole number.")
    .min(1, "Enter at least 1.")
    .max(500, "Enter 500 or less."),
});

export const DAYS_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const locationSchema = z
  .object({
    name: optionalText(60),
    ...addressFields,
    phone: z
      .string()
      .trim()
      .optional()
      .transform((v) => v || undefined)
      .pipe(phone.optional())
      .transform((v) => v ?? null),
    availability: z.enum(["UNKNOWN", "ACCEPTING_NEW_PATIENTS", "LIMITED", "NOT_ACCEPTING"]),
    offersEmergencyVisits: z.enum(["yes", "no", "unknown"]),
    isPrimary: z.literal("on").optional(),
    isActive: z.literal("on").optional(),
    hours: z.record(z.string(), z.object({ open: z.string(), close: z.string(), closed: z.boolean() })),
  })
  .superRefine((d, ctx) => {
    for (const day of DAYS_ORDER) {
      const h = d.hours[day];
      if (!h || h.closed) continue;
      if (!time.safeParse(h.open).success || !time.safeParse(h.close).success) {
        ctx.addIssue({ code: "custom", path: [`hours.${day}`], message: "Enter opening and closing times, or mark the day closed." });
      } else if (h.open >= h.close) {
        ctx.addIssue({ code: "custom", path: [`hours.${day}`], message: "Closing time must be after opening time." });
      }
    }
  });

export const providerSchema = z.object({
  fullName: z.string().trim().min(3, "Enter the full name.").max(100),
  credentials: z.enum(CREDENTIAL_OPTIONS, { message: "Choose DDS or DMD." }),
  specialty: optionalText(80),
  bio: optionalText(800),
  licenseNumber,
});

export const triState = (v: "yes" | "no" | "unknown") => (v === "yes" ? true : v === "no" ? false : null);
export const fromTriState = (v: boolean | null | undefined) => (v === true ? "yes" : v === false ? "no" : "unknown");

export function slugify(input: string) {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}
