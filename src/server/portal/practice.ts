import "server-only";
import { cache } from "react";
import { getDb } from "@/server/db";
import type { PracticeContext } from "@/server/auth/practice";

/** Read-only data for the dentist portal. Every query is filtered by the signed-in practice. */

export const getPracticeSummary = cache(async (ctx: PracticeContext) => {
  const db = await getDb();
  const now = new Date();
  const d = await db.dentist.findUniqueOrThrow({
    where: { id: ctx.dentistId },
    select: {
      id: true,
      slug: true,
      practiceName: true,
      description: true,
      status: true,
      verificationStatus: true,
      verificationSubmittedAt: true,
      verifiedAt: true,
      reviewMessage: true,
      monthlyReferralCapacity: true,
      isSampleData: true,
      _count: { select: { services: true, insurance: true } },
      locations: { where: { isActive: true }, select: { id: true, hours: true, availability: true } },
      providers: { select: { id: true, licenseNumber: true, verificationStatus: true } },
      subscriptions: {
        where: { status: { in: ["ACTIVE", "TRIALING", "PAST_DUE"] }, OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gte: now } }] },
        select: { status: true, plan: { select: { name: true } } },
        take: 1,
      },
    },
  });

  const checklist = [
    { key: "description", label: "Write a short practice description", done: Boolean(d.description && d.description.length >= 40), href: "/dashboard/profile" },
    { key: "locations", label: "Add office hours and availability", done: d.locations.some((l) => l.hours && l.availability !== "UNKNOWN"), href: "/dashboard/locations" },
    { key: "services", label: "Choose the services you offer", done: d._count.services > 0, href: "/dashboard/services" },
    { key: "insurance", label: "List the insurance you accept (or skip if none)", done: d._count.insurance > 0, href: "/dashboard/insurance" },
    { key: "providers", label: "Add each dentist with their Nevada license number", done: d.providers.length > 0 && d.providers.every((p) => p.licenseNumber), href: "/dashboard/dentists" },
  ];

  return {
    ...d,
    membership: d.subscriptions[0] ?? null,
    checklist,
    readyForReview: checklist.filter((c) => c.key !== "insurance").every((c) => c.done),
  };
});

export async function getProfile(ctx: PracticeContext) {
  const db = await getDb();
  return db.dentist.findUniqueOrThrow({
    where: { id: ctx.dentistId },
    select: {
      practiceName: true,
      description: true,
      phone: true,
      email: true,
      website: true,
      languages: true,
      acceptsSelfPay: true,
      offersMembershipPlan: true,
      monthlyReferralCapacity: true,
      status: true,
    },
  });
}

export async function getLocations(ctx: PracticeContext) {
  const db = await getDb();
  return db.dentistLocation.findMany({
    where: { dentistId: ctx.dentistId },
    orderBy: [{ isActive: "desc" }, { isPrimary: "desc" }, { createdAt: "asc" }],
  });
}

export async function getLocation(ctx: PracticeContext, id: string) {
  const db = await getDb();
  return db.dentistLocation.findFirst({ where: { id, dentistId: ctx.dentistId } });
}

export async function getServiceChoices(ctx: PracticeContext) {
  const db = await getDb();
  const [all, mine] = await Promise.all([
    db.service.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, slug: true, name: true, description: true } }),
    db.dentistService.findMany({ where: { dentistId: ctx.dentistId }, select: { serviceId: true } }),
  ]);
  const selected = new Set(mine.map((m) => m.serviceId));
  return all.map((s) => ({ ...s, selected: selected.has(s.id) }));
}

export async function getInsuranceChoices(ctx: PracticeContext) {
  const db = await getDb();
  const [plans, mine] = await Promise.all([
    db.insurancePlan.findMany({ where: { isActive: true }, orderBy: [{ planType: "asc" }, { carrier: "asc" }, { name: "asc" }] }),
    db.dentistInsurance.findMany({ where: { dentistId: ctx.dentistId } }),
  ]);
  const byPlan = new Map(mine.map((m) => [m.insurancePlanId, m]));
  return plans.map((p) => {
    const m = byPlan.get(p.id);
    return { id: p.id, name: p.name, carrier: p.carrier, planType: p.planType, participation: m?.participation ?? null, verificationStatus: m?.verificationStatus ?? null };
  });
}

export async function getProviders(ctx: PracticeContext) {
  const db = await getDb();
  return db.practiceProvider.findMany({ where: { dentistId: ctx.dentistId }, orderBy: { createdAt: "asc" } });
}

export async function getBilling(ctx: PracticeContext) {
  const db = await getDb();
  return db.subscription.findMany({
    where: { dentistId: ctx.dentistId },
    orderBy: { createdAt: "desc" },
    include: { plan: { select: { name: true, monthlyPriceCents: true } } },
  });
}

export async function getInvoices(ctx: PracticeContext) {
  const db = await getDb();
  return db.billingInvoice.findMany({ where: { dentistId: ctx.dentistId }, orderBy: { createdAt: "desc" }, take: 24 });
}
