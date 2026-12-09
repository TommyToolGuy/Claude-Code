"use server";

import { deliverSoon, queueMessages } from "@/server/notify";
import { siteOrigin } from "@/server/site";
import { redirect } from "next/navigation";
import { getDb } from "@/server/db";
import { getActiveMatchingConfig } from "@/server/matching";
import { hashPassword } from "@/server/auth/password";
import { createSession } from "@/server/auth/session";
import { rateLimit } from "@/server/rate-limit";
import { getRequestMeta } from "@/server/request-meta";
import { registrationSchema, slugify } from "@/lib/dentist-forms";
import { formObject, invalid, type FormState } from "@/lib/form-state";
import {
  AGREEMENT_ACCEPT_TEXT,
  ATTESTATION_TEXT,
  DENTIST_AGREEMENT_VERSION,
} from "@/content/legal/dentist-agreement";

/**
 * Dentist self-registration. Creates the user account, the practice (hidden from
 * patients until an admin approves it), the primary office, the lead dentist with
 * their license number, services, and a record of the agreement they accepted.
 */
export async function registerPractice(
  _prev: FormState,
  data: FormData,
): Promise<FormState> {
  const meta = await getRequestMeta();
  if (!(await rateLimit(`register:${meta.ipHash}`, 5, 60 * 60_000)).ok) {
    return {
      ok: false,
      error:
        "Too many registrations from this connection. Please call us instead.",
    };
  }

  const parsed = registrationSchema.safeParse(formObject(data, ["services"]));
  if (!parsed.success) return invalid(parsed.error);
  const d = parsed.data;

  const db = await getDb();
  const [zip, existing, services] = await Promise.all([
    db.zipCode.findUnique({ where: { zip: d.zip } }),
    db.user.findUnique({ where: { email: d.email }, select: { id: true } }),
    db.service.findMany({
      where: { slug: { in: d.services }, isActive: true },
      select: { id: true },
    }),
  ]);
  if (!zip) {
    return {
      ok: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: {
        zip: "We currently serve Nevada ZIP codes in the Las Vegas valley.",
      },
    };
  }
  if (existing) {
    return {
      ok: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: {
        email:
          "An account with this email already exists. Sign in instead, or call us.",
      },
    };
  }

  const base = slugify(d.practiceName) || "practice";
  let slug = base;
  for (
    let i = 2;
    await db.dentist.findUnique({ where: { slug }, select: { id: true } });
    i++
  )
    slug = `${base}-${i}`;

  const passwordHash = await hashPassword(d.password);
  const defaultCapacity = (await getActiveMatchingConfig()).defaultMonthlyCapacity;
  const [firstName, ...rest] = d.dentistName.split(/\s+/);

  let user;
  const notifyIds: string[] = [];
  const origin = await siteOrigin();
  try {
    user = await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: d.email,
          role: "DENTIST",
          firstName: d.firstName,
          lastName: d.lastName,
          credential: { create: { passwordHash } },
        },
      });
      const dentist = await tx.dentist.create({
        data: {
          slug,
          practiceName: d.practiceName,
          phone: d.practicePhone,
          email: d.email,
          website: d.website,
          status: "PENDING_REVIEW",
          verificationStatus: "UNVERIFIED",
          monthlyReferralCapacity: defaultCapacity,
          members: { create: { userId: user.id, role: "OWNER" } },
          providers: {
            create: {
              fullName: d.dentistName,
              credentials: d.credentials,
              licenseNumber: d.licenseNumber,
              licenseState: "NV",
            },
          },
          locations: {
            create: {
              addressLine1: d.addressLine1,
              addressLine2: d.addressLine2,
              city: d.city,
              state: "NV",
              zip: d.zip,
              latitude: zip.latitude,
              longitude: zip.longitude,
              geocodeSource: "zip_centroid",
              phone: d.practicePhone,
              isPrimary: true,
            },
          },
          services: {
            create: services.map((s) => ({
              serviceId: s.id,
              confirmedAt: new Date(),
            })),
          },
        },
      });
      await tx.agreementAcceptance.createMany({
        data: [
          {
            userId: user.id,
            dentistId: dentist.id,
            document: "dentist-agreement",
            version: DENTIST_AGREEMENT_VERSION,
            textSnapshot: AGREEMENT_ACCEPT_TEXT,
            ipHash: meta.ipHash,
          },
          {
            userId: user.id,
            dentistId: dentist.id,
            document: "registration-attestation",
            version: DENTIST_AGREEMENT_VERSION,
            textSnapshot: ATTESTATION_TEXT,
            ipHash: meta.ipHash,
          },
        ],
      });
      await tx.auditLog.create({
        data: {
          actorUserId: user.id,
          actorRole: "DENTIST",
          action: "practice.registered",
          entityType: "dentist",
          entityId: dentist.id,
          ipHash: meta.ipHash,
          metadata: { leadDentist: `${firstName} ${rest.join(" ")}`.trim() },
        },
      });
      notifyIds.push(
        ...(await queueMessages(tx, [
          { channel: "EMAIL", template: "practice_registration_received", to: user.email, vars: { link: `${origin}/dashboard` }, userId: user.id, dentistId: dentist.id },
        ])),
      );
      return user;
    });
  } catch (e) {
    if (e && typeof e === "object" && "code" in e && e.code === "P2002") {
      return {
        ok: false,
        error: "Please fix the highlighted fields.",
        fieldErrors: {
          email:
            "An account with this email already exists. Sign in instead, or call us.",
        },
      };
    }
    console.error("registerPractice failed", e);
    return {
      ok: false,
      error: "We couldn't create your account. Please try again, or call us.",
    };
  }

  await createSession(user.id);
  deliverSoon(notifyIds);
  redirect("/dashboard?welcome=1");
}
