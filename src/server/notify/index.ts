import "server-only";
import { after } from "next/server";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { getDb } from "@/server/db";
import { randomToken, sha256 } from "@/server/auth/password";
import { maskRecipient, renderEmail, renderSms, type TemplateName } from "@/lib/notification-templates";
import { emailProvider, sendEmail, sendSms, smsProvider, type MessagingEnv } from "@/lib/messaging";

type Tx = Prisma.TransactionClient | PrismaClient;
type Vars = Record<string, string | number | boolean | undefined>;

export type OutgoingMessage = {
  channel: "EMAIL" | "SMS";
  template: TemplateName;
  to: string;
  vars: Vars;
  userId?: string | null;
  referralId?: string | null;
  dentistId?: string | null;
};

const MAX_ATTEMPTS = 5;
const PATIENT_LINK_DAYS = 60;

const env = () => process.env as MessagingEnv;

/**
 * Adds messages to the outbox (inside the caller's transaction, so a message
 * exists only if the change it describes was saved). Text messages are skipped
 * while SMS_PROVIDER is "off".
 */
export async function queueMessages(tx: Tx, messages: OutgoingMessage[]) {
  const ids: string[] = [];
  for (const m of messages) {
    if (!m.to) continue;
    if (m.channel === "SMS" && smsProvider(env()) === "off") continue;
    const row = await tx.notification.create({
      data: {
        channel: m.channel,
        template: m.template,
        recipient: m.to,
        recipientMasked: maskRecipient(m.to),
        payload: m.vars as Prisma.InputJsonValue,
        userId: m.userId ?? null,
        referralId: m.referralId ?? null,
        dentistId: m.dentistId ?? null,
        nextAttemptAt: new Date(),
      },
      select: { id: true },
    });
    ids.push(row.id);
  }
  return ids;
}

/** Sends the given outbox messages after the response has gone back to the visitor. */
export function deliverSoon(ids: string[]) {
  if (ids.length === 0) return;
  after(async () => {
    try {
      await deliver(ids);
    } catch (e) {
      console.error("notification delivery failed; the scheduled job will retry", e);
    }
  });
}

/** Sends due messages (new ones and retries). Used by the scheduled job. */
export async function deliverDue(limit = 50) {
  const db = await getDb();
  const due = await db.notification.findMany({
    where: { status: { in: ["QUEUED", "FAILED"] }, attempts: { lt: MAX_ATTEMPTS }, nextAttemptAt: { lte: new Date() } },
    select: { id: true },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  return deliver(due.map((d) => d.id));
}

async function deliver(ids: string[]) {
  const db = await getDb();
  let sent = 0;
  for (const id of ids) {
    const n = await db.notification.findUnique({ where: { id } });
    if (!n || n.status === "SENT" || !n.recipient) continue;
    const vars = (n.payload ?? {}) as Vars;
    const template = n.template as TemplateName;
    let result;
    let preview: string | null = null;
    if (n.channel === "EMAIL") {
      const email = renderEmail(template, vars);
      result = await sendEmail(env(), { to: n.recipient, ...email });
      if (result.ok && result.provider === "log") preview = `Subject: ${email.subject}\n\n${email.text}`;
    } else {
      const body = renderSms(template, vars);
      if (!body) {
        await db.notification.update({ where: { id }, data: { status: "FAILED", error: "No text version of this message.", attempts: MAX_ATTEMPTS, recipient: null, payload: undefined } });
        continue;
      }
      result = await sendSms(env(), { to: n.recipient, body });
      if (result.ok && result.provider === "log") preview = body;
    }
    const attempts = n.attempts + 1;
    if (result.ok) {
      sent++;
      // Clear the address and message values once sent; keep only a masked address.
      await db.notification.update({
        where: { id },
        data: { status: "SENT", sentAt: new Date(), attempts, provider: result.provider, providerMessageId: result.id ?? null, recipient: null, payload: {}, previewText: preview, error: null },
      });
    } else {
      const giveUp = !result.retry || attempts >= MAX_ATTEMPTS;
      await db.notification.update({
        where: { id },
        data: {
          status: "FAILED",
          attempts: giveUp ? MAX_ATTEMPTS : attempts,
          provider: result.provider,
          error: result.error,
          // Retry after 2, 4, 8, 16 minutes.
          nextAttemptAt: giveUp ? null : new Date(Date.now() + 2 ** attempts * 60_000),
          ...(giveUp ? { recipient: null, payload: {} } : {}),
        },
      });
    }
  }
  return sent;
}

export const messagingStatus = () => ({ email: emailProvider(env()), sms: smsProvider(env()) });

// ───────────── Recipients ─────────────

/** Everyone on the practice's team, plus the practice's optional alert number for texts. */
export async function practiceMessages(tx: Tx, dentistId: string, template: TemplateName, vars: Vars, opts: { sms?: boolean } = {}) {
  const d = await tx.dentist.findUnique({
    where: { id: dentistId },
    select: { alertPhone: true, members: { where: { user: { status: "ACTIVE" } }, select: { user: { select: { id: true, email: true } } } } },
  });
  if (!d) return [];
  const out: OutgoingMessage[] = d.members.map((m) => ({ channel: "EMAIL", template, to: m.user.email, vars, userId: m.user.id, dentistId }));
  if (opts.sms && d.alertPhone) out.push({ channel: "SMS", template, to: d.alertPhone, vars, dentistId });
  return out;
}

/** The patient's email (if given) and, if they opted in, a text. */
export async function patientMessages(tx: Tx, referralId: string, template: TemplateName, vars: Vars) {
  const r = await tx.referral.findUnique({
    where: { id: referralId },
    select: {
      patient: { select: { email: true, phone: true, deletedAt: true } },
      consentRecords: { where: { type: "STATUS_UPDATES_BY_SMS", granted: true, revokedAt: null }, select: { id: true }, take: 1 },
    },
  });
  if (!r?.patient || r.patient.deletedAt) return [];
  const out: OutgoingMessage[] = [];
  if (r.patient.email) out.push({ channel: "EMAIL", template, to: r.patient.email, vars, referralId });
  if (r.patient.phone && r.consentRecords.length > 0) out.push({ channel: "SMS", template, to: r.patient.phone, vars, referralId });
  return out;
}

export async function adminMessages(tx: Tx, template: TemplateName, vars: Vars) {
  const admins = await tx.user.findMany({
    where: { role: "ADMIN", status: "ACTIVE", adminRole: { in: ["OWNER", "OPERATIONS"] } },
    select: { id: true, email: true },
  });
  return admins.map((a): OutgoingMessage => ({ channel: "EMAIL", template, to: a.email, vars, userId: a.id }));
}

/** A new private link for the patient to view and manage their request. */
export async function createPatientLink(tx: Tx, referralId: string, origin: string) {
  const token = randomToken();
  await tx.patientAccessToken.create({
    data: { referralId, tokenHash: await sha256(token), expiresAt: new Date(Date.now() + PATIENT_LINK_DAYS * 86_400_000) },
  });
  return `${origin}/request/${token}`;
}
