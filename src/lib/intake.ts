import { z } from "zod";

/** Shared validation for the patient request form (used in the browser and re-checked on the server). */

export const URGENCY_OPTIONS = [
  { value: "EMERGENCY", label: "As soon as possible", hint: "Pain, swelling, a broken tooth or another urgent problem" },
  { value: "THIS_WEEK", label: "Within a week", hint: "Something is bothering me and I'd like to be seen soon" },
  { value: "NEXT_FEW_WEEKS", label: "In the next few weeks", hint: "A checkup, cleaning or planned treatment" },
  { value: "FLEXIBLE", label: "I'm flexible", hint: "I'm planning ahead or exploring options" },
] as const;

export const PAYMENT_OPTIONS = [
  { value: "INSURANCE", label: "I have dental insurance" },
  { value: "SELF_PAY", label: "I'll pay myself (no insurance)" },
  { value: "IN_OFFICE_MEMBERSHIP", label: "I'd like an in-office savings plan" },
  { value: "NOT_SURE", label: "I'm not sure yet" },
] as const;

export const CONTACT_METHODS = [
  { value: "phone", label: "Phone call" },
  { value: "sms", label: "Text message" },
  { value: "email", label: "Email" },
] as const;

const slug = z.string().regex(/^[a-z0-9-]{1,80}$/);

export const matchRequestSchema = z.object({
  zip: z.string().regex(/^\d{5}$/, "ZIP codes are 5 digits, like 89052."),
  service: slug,
  urgency: z.enum(["EMERGENCY", "THIS_WEEK", "NEXT_FEW_WEEKS", "FLEXIBLE"]),
  paymentPreference: z.enum(["INSURANCE", "SELF_PAY", "IN_OFFICE_MEMBERSHIP", "NOT_SURE"]),
  insurancePlan: slug.nullish(),
  preferredPractice: slug.nullish(),
});

export type MatchRequestInput = z.infer<typeof matchRequestSchema>;

export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, ""))
  .refine((v) => v === "" || /^\d{10}$/.test(v), "Please enter a 10-digit US phone number.");

export const contactSchema = z
  .object({
    firstName: z.string().trim().min(1, "Please enter your first name.").max(60),
    lastName: z.string().trim().min(1, "Please enter your last name.").max(60),
    phone: phoneSchema,
    email: z.union([z.literal(""), z.string().trim().email("Please enter a valid email address.").max(200)]),
    preferredContact: z.enum(["phone", "sms", "email"]),
    consentShare: z.literal(true, { message: "Please agree so we can share your request with the practice." }),
    consentTerms: z.literal(true, { message: "Please agree to the Terms of Service and Privacy Policy." }),
    consentContact: z.boolean().optional(),
    updatesBySms: z.boolean().optional(),
  })
  .superRefine((v, ctx) => {
    for (const [path, message] of Object.entries(contactMethodIssues(v))) ctx.addIssue({ code: "custom", path: [path], message });
  });

/**
 * Checks that the chosen contact method has the details it needs.
 * Also run separately in the browser so these errors show alongside the others.
 */
export function contactMethodIssues(v: { phone: string; email: string; preferredContact: string; consentContact?: boolean }) {
  const out: Record<string, string> = {};
  const phone = v.phone.replace(/\D/g, "");
  if ((v.preferredContact === "phone" || v.preferredContact === "sms") && !phone) out.phone = "Please enter a phone number so the practice can reach you.";
  if (v.preferredContact === "email" && !v.email.trim()) out.email = "Please enter an email address so the practice can reach you.";
  // The patient ticks the exact sentence that's stored as their contact consent.
  if (!v.consentContact)
    out.consentContact =
      v.preferredContact === "sms"
        ? "Please agree to receive texts, or choose another contact method."
        : v.preferredContact === "email"
          ? "Please agree that the practice may email you, or choose another contact method."
          : "Please agree that the practice may call you, or choose another contact method.";
  return out;
}

export type ContactInput = z.input<typeof contactSchema>;

export const submitSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("DIRECT"), request: matchRequestSchema }),
  z.object({
    mode: z.enum(["EXCLUSIVE", "MULTIPLE"]),
    request: matchRequestSchema,
    locationIds: z.array(z.string().min(1).max(40)).min(1).max(3),
    contact: contactSchema,
  }),
]);

export type SubmitInput = z.input<typeof submitSchema>;

/** First error message per field, for showing next to form inputs. */
export function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
