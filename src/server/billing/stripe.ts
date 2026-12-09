import "server-only";
import Stripe from "stripe";
import { headers } from "next/headers";
import { getDb } from "@/server/db";

/**
 * Stripe connection for dentist memberships. Only practice billing details go
 * to Stripe: practice name, billing email and the plan. Never patient data.
 *
 * Needs STRIPE_SECRET_KEY (use a test key, sk_test_..., until launch) and,
 * for webhooks, STRIPE_WEBHOOK_SECRET. Without them, billing shows as
 * "not connected" and nothing breaks.
 */
let client: Stripe | null = null;

export function stripeConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export function stripeTestMode() {
  return (process.env.STRIPE_SECRET_KEY ?? "").startsWith("sk_test_");
}

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  // The fetch-based client works on both Node and Cloudflare Workers.
  client ??= new Stripe(key, { httpClient: Stripe.createFetchHttpClient(), appInfo: { name: "Smile 702" } });
  return client;
}

export async function siteOrigin() {
  if (process.env.NEXT_PUBLIC_SITE_URL && !process.env.NEXT_PUBLIC_SITE_URL.includes("localhost")) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** The practice's Stripe customer, created the first time it's needed. */
async function ensureCustomer(stripe: Stripe, dentistId: string) {
  const db = await getDb();
  const d = await db.dentist.findUniqueOrThrow({ where: { id: dentistId }, select: { id: true, practiceName: true, email: true, stripeCustomerId: true } });
  if (d.stripeCustomerId) return d.stripeCustomerId;
  const customer = await stripe.customers.create({ name: d.practiceName, email: d.email ?? undefined, metadata: { dentistId: d.id } });
  await db.dentist.update({ where: { id: d.id }, data: { stripeCustomerId: customer.id } });
  return customer.id;
}

export type BillingResult = { ok: true; url: string } | { ok: false; error: string };

/** Starts Stripe Checkout for a monthly plan. Promotion codes allow founding-member discounts. */
export async function createCheckout(dentistId: string, planCode: string): Promise<BillingResult> {
  const stripe = getStripe();
  if (!stripe) return { ok: false, error: "Online billing isn't connected yet. Please call us to start your membership." };
  const db = await getDb();
  const plan = await db.subscriptionPlan.findUnique({ where: { code: planCode } });
  if (!plan || !plan.isActive || !plan.isPublic) return { ok: false, error: "That plan isn't available." };
  if (!plan.stripePriceId) return { ok: false, error: "That plan isn't set up for online payment yet. Please call us." };

  const existing = await db.subscription.findFirst({ where: { dentistId, status: { in: ["ACTIVE", "TRIALING", "PAST_DUE"] } } });
  if (existing?.source === "stripe") return { ok: false, error: "You already have a membership. Use “Manage billing” to change plans." };

  const customer = await ensureCustomer(stripe, dentistId);
  const origin = await siteOrigin();
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: dentistId,
    line_items: [{ price: plan.stripePriceId, quantity: 1 }],
    allow_promotion_codes: true,
    subscription_data: { metadata: { dentistId, planCode: plan.code } },
    success_url: `${origin}/dashboard/billing?checkout=success`,
    cancel_url: `${origin}/dashboard/billing?checkout=cancelled`,
  });
  return session.url ? { ok: true, url: session.url } : { ok: false, error: "Stripe didn't return a checkout page. Please try again." };
}

/** Stripe's hosted billing page: change plan, update card, see invoices, cancel. */
export async function createPortal(dentistId: string): Promise<BillingResult> {
  const stripe = getStripe();
  if (!stripe) return { ok: false, error: "Online billing isn't connected yet." };
  const db = await getDb();
  const d = await db.dentist.findUnique({ where: { id: dentistId }, select: { stripeCustomerId: true } });
  if (!d?.stripeCustomerId) return { ok: false, error: "There's no billing account yet. Choose a plan first." };
  const session = await stripe.billingPortal.sessions.create({ customer: d.stripeCustomerId, return_url: `${await siteOrigin()}/dashboard/billing` });
  return { ok: true, url: session.url };
}

/** Creates the Stripe product and monthly price for a plan (admin "Connect to Stripe"). */
export async function syncPlanToStripe(planId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const stripe = getStripe();
  if (!stripe) return { ok: false, error: "Add STRIPE_SECRET_KEY first." };
  const db = await getDb();
  const plan = await db.subscriptionPlan.findUniqueOrThrow({ where: { id: planId } });
  if (plan.monthlyPriceCents === null) return { ok: false, error: "Custom-priced plans are billed by arrangement, not through checkout." };
  const product = await stripe.products.create({ name: `${plan.name} membership`, description: plan.description ?? undefined, metadata: { planCode: plan.code } });
  const price = await stripe.prices.create({
    product: product.id,
    currency: "usd",
    unit_amount: plan.monthlyPriceCents,
    recurring: { interval: "month" },
    metadata: { planCode: plan.code },
  });
  await db.subscriptionPlan.update({ where: { id: plan.id }, data: { stripePriceId: price.id } });
  return { ok: true };
}
