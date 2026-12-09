"use server";

import { z } from "zod";
import { getDb } from "@/server/db";
import { rateLimit } from "@/server/rate-limit";
import { getRequestMeta } from "@/server/request-meta";
import { adminMessages, deliverSoon, queueMessages } from "@/server/notify";
import { siteOrigin } from "@/server/site";
import { formObject, invalid, type FormState } from "@/lib/form-state";
import { phoneSchema } from "@/lib/intake";

const DAYS_TO_ANSWER = 45; // NRS 603A.510

const privacySchema = z
  .object({
    type: z.enum(["ACCESS", "LIST_RECIPIENTS", "STOP_SHARING", "DELETE", "CORRECT", "APPEAL"], { message: "Choose what you'd like us to do." }),
    name: z.string().trim().min(2, "Enter your full name.").max(120),
    email: z.union([z.literal(""), z.string().trim().toLowerCase().email("Enter a valid email address.").max(200)]),
    phone: phoneSchema,
    reference: z
      .string()
      .trim()
      .toUpperCase()
      .max(20)
      .refine((v) => v === "" || /^S7-[2-9A-Z]{8}$/.test(v), "References look like S7-4K9QX2AB."),
    details: z.string().trim().max(2000).optional(),
    website: z.string().max(0, "Leave this empty.").optional(), // honeypot
  })
  .refine((v) => v.email || v.phone, { message: "Give an email or phone number so we can reply.", path: ["email"] });

export async function submitPrivacyRequestAction(_prev: FormState, data: FormData): Promise<FormState> {
  const parsed = privacySchema.safeParse(formObject(data));
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const meta = await getRequestMeta();
  if (!(await rateLimit(`privacy:${meta.ipHash}`, 5, 60 * 60_000)).ok) return { ok: false, error: "Too many requests. Please wait an hour or call us." };

  const db = await getDb();
  const dueAt = new Date(Date.now() + DAYS_TO_ANSWER * 86_400_000);
  const dueDate = dueAt.toLocaleDateString("en-US", { timeZone: "America/Los_Angeles", month: "long", day: "numeric", year: "numeric" });
  const origin = await siteOrigin();
  const ids = await db.$transaction(async (tx) => {
    const req = await tx.privacyRequest.create({
      data: { type: v.type, name: v.name, email: v.email || null, phone: v.phone || null, reference: v.reference || null, details: v.details || null, dueAt, ipHash: meta.ipHash },
    });
    await tx.auditLog.create({ data: { action: "privacy.request_received", entityType: "privacy_request", entityId: req.id, ipHash: meta.ipHash, metadata: { type: v.type } } });
    return queueMessages(tx, [
      ...(v.email ? [{ channel: "EMAIL" as const, template: "privacy_request_received" as const, to: v.email, vars: { dueDate } }] : []),
      ...(await adminMessages(tx, "admin_privacy_request", { link: `${origin}/admin/requests?tab=privacy`, dueDate })),
    ]);
  });
  deliverSoon(ids);
  return { ok: true, message: `Thanks. We received your request and will respond by ${dueDate}. We may contact you to confirm your identity first.` };
}

const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address so we can reply.").max(200),
  phone: phoneSchema,
  topic: z.enum(["patient", "dentist", "privacy", "other"], { message: "Choose a topic." }),
  message: z.string().trim().min(10, "Tell us a bit more (at least 10 characters).").max(2000, "Please keep it under 2,000 characters."),
  website: z.string().max(0).optional(), // honeypot
});

export async function submitContactAction(_prev: FormState, data: FormData): Promise<FormState> {
  const parsed = contactSchema.safeParse(formObject(data));
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const meta = await getRequestMeta();
  if (!(await rateLimit(`contact:${meta.ipHash}`, 5, 60 * 60_000)).ok) return { ok: false, error: "Too many messages. Please wait an hour or call us." };
  const db = await getDb();
  const origin = await siteOrigin();
  const ids = await db.$transaction(async (tx) => {
    await tx.contactMessage.create({ data: { name: v.name, email: v.email, phone: v.phone || null, topic: v.topic, message: v.message, ipHash: meta.ipHash } });
    return queueMessages(tx, await adminMessages(tx, "admin_contact_message", { link: `${origin}/admin/requests?tab=messages` }));
  });
  deliverSoon(ids);
  return { ok: true, message: "Thanks, your message was sent. We usually reply within one business day." };
}
