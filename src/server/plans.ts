import "server-only";
import { cache } from "react";
import { getDb } from "./db";

export type PublicPlan = { code: string; name: string; description: string | null; priceCents: number | null; features: string[] };

/** Membership plans shown on the For Dentists page and in the dashboard. */
export const getPublicPlans = cache(async (): Promise<PublicPlan[]> => {
  const db = await getDb();
  const rows = await db.subscriptionPlan.findMany({ where: { isActive: true, isPublic: true }, orderBy: { sortOrder: "asc" } });
  return rows.map((p) => ({
    code: p.code,
    name: p.name,
    description: p.description,
    priceCents: p.monthlyPriceCents,
    features: Array.isArray(p.features) ? p.features.filter((f): f is string => typeof f === "string") : [],
  }));
});

export function formatPrice(cents: number | null) {
  return cents === null ? "Custom" : `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}
