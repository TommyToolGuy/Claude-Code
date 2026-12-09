import "server-only";
import { getDb } from "@/server/db";
import { getRequestMeta } from "@/server/request-meta";
import type { SessionUser } from "@/server/auth/session";
import type { Prisma, PracticeStatus, ReferralStatus, VerificationStatus } from "@/generated/prisma/client";

/** Read queries for the admin pages. */

const PAGE = 50;

export async function listPractices(f: { q?: string; status?: PracticeStatus; verification?: VerificationStatus; page?: number }) {
  const db = await getDb();
  const where: Prisma.DentistWhereInput = {
    ...(f.status ? { status: f.status } : { status: { not: "ARCHIVED" } }),
    ...(f.verification ? { verificationStatus: f.verification } : {}),
    ...(f.q ? { OR: [{ practiceName: { contains: f.q, mode: "insensitive" } }, { locations: { some: { zip: f.q } } }, { email: { contains: f.q, mode: "insensitive" } }] } : {}),
  };
  const [rows, total] = await Promise.all([
    db.dentist.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: ((f.page ?? 1) - 1) * PAGE,
      take: PAGE,
      select: {
        id: true,
        practiceName: true,
        status: true,
        verificationStatus: true,
        isSampleData: true,
        createdAt: true,
        locations: { where: { isPrimary: true }, select: { city: true, zip: true }, take: 1 },
        subscriptions: { where: { status: { in: ["ACTIVE", "TRIALING", "PAST_DUE"] } }, select: { status: true, plan: { select: { name: true } } }, take: 1 },
        _count: { select: { matches: { where: { status: "OFFERED" } } } },
      },
    }),
    db.dentist.count({ where }),
  ]);
  return { rows, total, pageSize: PAGE };
}

export async function getPracticeAdmin(id: string) {
  const db = await getDb();
  const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
  const d = await db.dentist.findUnique({
    where: { id },
    include: {
      providers: { orderBy: { createdAt: "asc" } },
      locations: { orderBy: [{ isPrimary: "desc" }] },
      services: { include: { service: { select: { name: true } } } },
      insurance: { include: { insurancePlan: { select: { name: true } } } },
      members: { include: { user: { select: { email: true, firstName: true, lastName: true, lastLoginAt: true, status: true } } } },
      subscriptions: { orderBy: { createdAt: "desc" }, include: { plan: { select: { name: true, monthlyPriceCents: true } } } },
      invoices: { orderBy: { createdAt: "desc" }, take: 12 },
    },
  });
  if (!d) return null;
  const [matchStats, thisMonth] = await Promise.all([
    db.referralMatch.groupBy({ by: ["status"], where: { dentistId: id }, _count: true }),
    db.referralMatch.count({ where: { dentistId: id, status: { in: ["OFFERED", "ACCEPTED"] }, offeredAt: { gte: monthStart } } }),
  ]);
  return { ...d, matchStats: Object.fromEntries(matchStats.map((m) => [m.status, m._count])), thisMonth };
}

export async function listReferrals(f: { status?: ReferralStatus; q?: string; page?: number }) {
  const db = await getDb();
  const where: Prisma.ReferralWhereInput = {
    ...(f.status ? { status: f.status } : {}),
    ...(f.q ? { OR: [{ reference: f.q.toUpperCase() }, { zip: f.q }] } : {}),
  };
  const [rows, total] = await Promise.all([
    db.referral.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: ((f.page ?? 1) - 1) * PAGE,
      take: PAGE,
      select: {
        id: true,
        reference: true,
        status: true,
        mode: true,
        zip: true,
        urgency: true,
        createdAt: true,
        source: true,
        service: { select: { name: true } },
        matches: { where: { status: { not: "PROPOSED" } }, select: { status: true, dentist: { select: { practiceName: true } } }, orderBy: { rank: "asc" } },
      },
    }),
    db.referral.count({ where }),
  ]);
  return { rows, total, pageSize: PAGE };
}

/** One request for admins. Identity only when asked for and allowed; each reveal is logged. */
export async function getReferralAdmin(id: string, opts: { reveal: boolean; admin: SessionUser }) {
  const db = await getDb();
  const r = await db.referral.findUnique({
    where: { id },
    include: {
      service: { select: { name: true } },
      insurancePlan: { select: { name: true } },
      matches: {
        orderBy: { rank: "asc" },
        include: { dentist: { select: { id: true, practiceName: true, status: true } }, location: { select: { name: true, city: true } } },
      },
      events: { orderBy: { createdAt: "asc" }, include: { actor: { select: { email: true } } } },
      consentRecords: { orderBy: { grantedAt: "asc" }, include: { dentist: { select: { practiceName: true } } } },
      patient: { select: { id: true, firstName: true, lastName: true, email: true, phone: true, preferredContact: true, deletedAt: true, dataRetentionUntil: true } },
    },
  });
  if (!r) return null;
  const { patient, ...rest } = r;
  let identity = null;
  if (opts.reveal && patient && !patient.deletedAt) {
    const meta = await getRequestMeta();
    await db.auditLog.create({
      data: { actorUserId: opts.admin.id, actorRole: "ADMIN", action: "referral.patient_viewed", entityType: "referral", entityId: r.id, ipHash: meta.ipHash, metadata: { by: "admin" } },
    });
    identity = { firstName: patient.firstName, lastName: patient.lastName, email: patient.email, phone: patient.phone, preferredContact: patient.preferredContact };
  }
  return {
    ...rest,
    hasPatient: Boolean(patient),
    patientDeleted: Boolean(patient?.deletedAt),
    retentionUntil: patient?.dataRetentionUntil ?? null,
    identity,
  };
}

export async function listAuditLog(f: { action?: string; access?: boolean; page?: number }) {
  const db = await getDb();
  const where: Prisma.AuditLogWhereInput = f.access
    ? { action: { in: ["referral.patient_viewed", "auth.login", "auth.login_failed"] } }
    : f.action
      ? { action: { startsWith: f.action } }
      : {};
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: ((f.page ?? 1) - 1) * PAGE, take: PAGE, include: { actor: { select: { email: true } } } }),
    db.auditLog.count({ where }),
  ]);
  return { rows, total, pageSize: PAGE };
}

export async function listConsents(f: { type?: string; page?: number }) {
  const db = await getDb();
  const where: Prisma.ConsentRecordWhereInput = f.type ? { type: f.type as Prisma.ConsentRecordWhereInput["type"] } : {};
  const [rows, total] = await Promise.all([
    db.consentRecord.findMany({
      where,
      orderBy: { grantedAt: "desc" },
      skip: ((f.page ?? 1) - 1) * PAGE,
      take: PAGE,
      select: {
        id: true,
        type: true,
        version: true,
        granted: true,
        grantedAt: true,
        revokedAt: true,
        textSnapshot: true,
        referral: { select: { id: true, reference: true } },
        dentist: { select: { practiceName: true } },
      },
    }),
    db.consentRecord.count({ where }),
  ]);
  return { rows, total, pageSize: PAGE };
}

export async function retentionSummary() {
  const db = await getDb();
  const now = new Date();
  const [due, active, deleted, nextDue] = await Promise.all([
    db.patient.count({ where: { deletedAt: null, dataRetentionUntil: { lt: now } } }),
    db.patient.count({ where: { deletedAt: null } }),
    db.patient.count({ where: { deletedAt: { not: null } } }),
    db.patient.findFirst({ where: { deletedAt: null, dataRetentionUntil: { gte: now } }, orderBy: { dataRetentionUntil: "asc" }, select: { dataRetentionUntil: true } }),
  ]);
  return { due, active, deleted, nextDue: nextDue?.dataRetentionUntil ?? null };
}
