"use server";

import { getDb } from "@/server/db";
import { findMatches } from "@/server/matching";
import { resolveZip } from "@/server/practices";
import { rateLimit } from "@/server/rate-limit";
import { notifyPatientReceived, notifyPracticesOffered } from "@/server/referral-flow";
import { recordEvent } from "@/server/analytics";
import { getRequestMeta } from "@/server/request-meta";
import { CONSENT_VERSION, SMS_UPDATES_CONSENT_TEXT, TERMS_CONSENT_TEXT, contactConsentText, shareConsentText } from "@/content/consent";
import { fieldErrors, matchRequestSchema, submitSchema, type MatchRequestInput, type SubmitInput } from "@/lib/intake";

const MAX_RESULTS = 3;
const RETENTION_MONTHS = 24; // placeholder policy; confirm with counsel

export type PreviewMatch = {
  locationId: string;
  practiceSlug: string;
  practiceName: string;
  locationName: string | null;
  address: string;
  distanceMiles: number;
  reasons: string[];
  isSampleData: boolean;
  chosenByPatient: boolean;
};

export type PreviewResult =
  | { ok: true; matches: PreviewMatch[]; inServiceArea: boolean; city: string; notice?: string }
  | { ok: false; error: string; fields?: Record<string, string> };

async function runMatching(input: MatchRequestInput) {
  const origin = await resolveZip(input.zip);
  if (!origin) return { error: "We couldn't find that ZIP code. Please double-check it." } as const;
  const { matches, config } = await findMatches({
    latitude: origin.latitude,
    longitude: origin.longitude,
    serviceSlug: input.service,
    urgency: input.urgency,
    paymentPreference: input.paymentPreference,
    insurancePlanSlug: input.paymentPreference === "INSURANCE" ? input.insurancePlan : null,
  });

  let notice: string | undefined;
  let ordered = matches;
  if (input.preferredPractice) {
    const idx = matches.findIndex((m) => m.candidate.practiceSlug === input.preferredPractice);
    if (idx > 0) ordered = [matches[idx], ...matches.slice(0, idx), ...matches.slice(idx + 1)];
    if (idx === -1)
      notice = "The practice you picked isn't able to take requests for this type of care right now, so here are other good options.";
  }
  return { origin, matches: ordered, notice, config } as const;
}

/** Step 5: find matching practices. Uses no personal information. */
export async function previewMatches(raw: MatchRequestInput): Promise<PreviewResult> {
  const meta = await getRequestMeta();
  if (!(await rateLimit(`preview:${meta.ipHash}`, 30, 60_000)).ok) return { ok: false, error: "Too many searches. Please wait a minute and try again." };

  const parsed = matchRequestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Please check your answers.", fields: fieldErrors(parsed.error) };

  try {
    await recordEvent({ type: "match_preview", path: "/find-a-dentist", zip: parsed.data.zip, serviceSlug: parsed.data.service });
    const r = await runMatching(parsed.data);
    if ("error" in r) return { ok: false, error: r.error! };
    return {
      ok: true,
      inServiceArea: r.origin.inServiceArea,
      city: r.origin.city,
      notice: r.notice,
      matches: r.matches.slice(0, Math.min(MAX_RESULTS, r.config.maxPracticesPerReferral)).map((m, i) => ({
        locationId: m.candidate.locationId,
        practiceSlug: m.display.practiceSlug,
        practiceName: m.display.practiceName,
        locationName: m.display.locationName,
        address: m.display.address,
        distanceMiles: m.distanceMiles,
        reasons: m.reasons,
        isSampleData: m.display.isSampleData,
        chosenByPatient: i === 0 && parsed.data.preferredPractice === m.candidate.practiceSlug,
      })),
    };
  } catch (e) {
    console.error("previewMatches failed", e);
    return { ok: false, error: "Something went wrong on our side. Please try again, or call us." };
  }
}

export type SubmitResult = { ok: true; reference: string } | { ok: false; error: string; fields?: Record<string, string> };

function newReference() {
  const alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // no 0/O/1/I/L
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return `S7-${Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("")}`;
}

/**
 * Step 6: create the referral.
 * Re-runs matching on the server (never trusts the browser), checks the chosen
 * practices are actually eligible, then saves everything in one transaction:
 * patient identity, the referral, the offered match(es), consent records with the
 * exact wording shown, timeline events and an audit log entry.
 */
export async function submitReferral(raw: SubmitInput): Promise<SubmitResult> {
  const meta = await getRequestMeta();
  if (!(await rateLimit(`submit:${meta.ipHash}`, 5, 10 * 60_000)).ok)
    return { ok: false, error: "We've received several requests from this device. Please wait a few minutes or call us." };

  const parsed = submitSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Please check the highlighted fields.", fields: fieldErrors(parsed.error) };
  const input = parsed.data;

  try {
    const r = await runMatching(input.request);
    if ("error" in r) return { ok: false, error: r.error! };
    const db = await getDb();
    const service = await db.service.findUnique({ where: { slug: input.request.service } });
    if (!service) return { ok: false, error: "Please choose a type of care." };
    const plan =
      input.request.paymentPreference === "INSURANCE" && input.request.insurancePlan
        ? await db.insurancePlan.findFirst({ where: { slug: input.request.insurancePlan, isActive: true } })
        : null;

    const top = r.matches.slice(0, Math.min(MAX_RESULTS, r.config.maxPracticesPerReferral));
    const now = new Date();
    const reference = newReference();
    const base = {
      reference,
      zip: input.request.zip,
      latitude: r.origin.latitude,
      longitude: r.origin.longitude,
      serviceId: service.id,
      urgency: input.request.urgency,
      paymentPreference: input.request.paymentPreference,
      insurancePlanId: plan?.id ?? null,
      submittedAt: now,
      source: "web",
    };

    // Direct contact: no personal information is collected or shared.
    if (input.mode === "DIRECT") {
      await db.referral.create({
        data: {
          ...base,
          mode: "DIRECT",
          status: top.length ? "SUBMITTED" : "NO_MATCH",
          matches: {
            create: top.map((m, i) => ({
              dentistId: m.candidate.dentistId,
              locationId: m.candidate.locationId,
              rank: i + 1,
              score: m.score,
              scoreBreakdown: m.breakdown,
              distanceMiles: m.distanceMiles,
              status: "PROPOSED",
            })),
          },
          events: { create: { type: "submitted", data: { mode: "DIRECT", matches: top.length } } },
        },
      });
      return { ok: true, reference };
    }

    // Exclusive or multiple: the chosen practices must be among the eligible top matches.
    const chosen = input.locationIds.map((id) => top.find((m) => m.candidate.locationId === id));
    if (chosen.some((c) => !c)) return { ok: false, error: "One of the practices you chose is no longer available. Please go back and choose again." };
    if (input.mode === "EXCLUSIVE" && chosen.length !== 1) return { ok: false, error: "Please choose one practice." };
    if (input.mode === "MULTIPLE" && chosen.length < 2) return { ok: false, error: "Please choose at least two practices, or pick one." };
    const offered = chosen as NonNullable<(typeof chosen)[number]>[];
    const offeredIds = new Set(offered.map((m) => m.candidate.locationId));
    const backups = top.filter((m) => !offeredIds.has(m.candidate.locationId));

    const c = input.contact;
    const expiresAt = new Date(now.getTime() + r.config.offerExpiryHours * 3_600_000);
    const shareText = shareConsentText(offered.map((m) => m.display.practiceName));
    const retentionUntil = new Date(now);
    retentionUntil.setMonth(retentionUntil.getMonth() + RETENTION_MONTHS);

    await db.$transaction(async (tx) => {
      const patient = await tx.patient.create({
        data: {
          firstName: c.firstName,
          lastName: c.lastName,
          phone: c.phone || null,
          email: c.email || null,
          preferredContact: c.preferredContact,
          zip: input.request.zip,
          dataRetentionUntil: retentionUntil,
        },
      });

      const referral = await tx.referral.create({
        data: { ...base, patientId: patient.id, mode: input.mode, status: "SENT_TO_PRACTICE" },
      });

      const createdMatches = [];
      for (const [i, m] of [...offered, ...backups].entries()) {
        const isOffered = offeredIds.has(m.candidate.locationId);
        createdMatches.push(
          await tx.referralMatch.create({
            data: {
              referralId: referral.id,
              dentistId: m.candidate.dentistId,
              locationId: m.candidate.locationId,
              rank: i + 1,
              score: m.score,
              scoreBreakdown: m.breakdown,
              distanceMiles: m.distanceMiles,
              status: isOffered ? "OFFERED" : "PROPOSED",
              offeredAt: isOffered ? now : null,
              expiresAt: isOffered ? expiresAt : null,
            },
          }),
        );
      }

      const consentBase = { patientId: patient.id, referralId: referral.id, granted: true, version: CONSENT_VERSION, ipHash: meta.ipHash, userAgent: meta.userAgent };
      await tx.consentRecord.createMany({
        data: [
          { ...consentBase, type: "TERMS_OF_SERVICE", textSnapshot: TERMS_CONSENT_TEXT },
          { ...consentBase, type: "PRIVACY_POLICY", textSnapshot: TERMS_CONSENT_TEXT },
          ...offered.map((m) => ({
            ...consentBase,
            dentistId: m.candidate.dentistId,
            type: input.mode === "MULTIPLE" ? ("SHARE_WITH_MULTIPLE_PRACTICES" as const) : ("SHARE_WITH_PRACTICE" as const),
            textSnapshot: shareText,
          })),
          {
            ...consentBase,
            type: c.preferredContact === "sms" ? "CONTACT_BY_SMS" : c.preferredContact === "email" ? "CONTACT_BY_EMAIL" : "CONTACT_BY_PHONE",
            textSnapshot: contactConsentText(c.preferredContact),
          },
          ...(c.updatesBySms && c.phone ? [{ ...consentBase, type: "STATUS_UPDATES_BY_SMS" as const, textSnapshot: SMS_UPDATES_CONSENT_TEXT }] : []),
        ],
      });

      await tx.referralEvent.createMany({
        data: [
          { referralId: referral.id, type: "submitted", data: { mode: input.mode, consentVersion: CONSENT_VERSION } },
          ...createdMatches
            .filter((m) => m.status === "OFFERED")
            .map((m) => ({ referralId: referral.id, matchId: m.id, type: "offered", data: { rank: m.rank, score: m.score } })),
        ],
      });

      await tx.auditLog.create({
        data: { action: "referral.created", entityType: "referral", entityId: referral.id, ipHash: meta.ipHash, metadata: { mode: input.mode, offered: offered.length } },
      });

      // Emails/texts go out after the response; they contain no health details.
      await notifyPracticesOffered(
        tx,
        createdMatches.filter((m) => m.status === "OFFERED").map((m) => ({ id: m.id, dentistId: m.dentistId })),
        r.config.offerExpiryHours,
      );
      await notifyPatientReceived(tx, referral.id, reference);
    });

    return { ok: true, reference };
  } catch (e) {
    console.error("submitReferral failed", e);
    return { ok: false, error: "We couldn't send your request. Please try again, or call us." };
  }
}

