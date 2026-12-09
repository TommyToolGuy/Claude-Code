import "server-only";
import type Stripe from "stripe";
import { getDb } from "@/server/db";
import { fromUnix, mapStripeStatus } from "@/lib/stripe-mapping";

/**
 * Applies a verified Stripe webhook event to our database. Each event id is
 * stored, so a repeated delivery is ignored.
 */
export async function handleStripeEvent(event: Stripe.Event): Promise<"processed" | "duplicate" | "ignored"> {
  const db = await getDb();
  const seen = await db.stripeEvent.findUnique({ where: { id: event.id } });
  if (seen) return "duplicate";

  let handled = true;
  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
      await upsertSubscription(event.data.object);
      break;
    case "invoice.finalized":
    case "invoice.paid":
    case "invoice.payment_failed":
    case "invoice.voided":
    case "invoice.marked_uncollectible":
      await upsertInvoice(event.data.object);
      break;
    default:
      handled = false;
  }
  await db.stripeEvent.create({ data: { id: event.id, type: event.type } }).catch(() => {});
  return handled ? "processed" : "ignored";
}

const customerId = (c: string | { id: string } | null) => (typeof c === "string" ? c : (c?.id ?? null));

async function findDentist(customer: string | null, metadataDentistId?: string) {
  const db = await getDb();
  if (metadataDentistId) {
    const d = await db.dentist.findUnique({ where: { id: metadataDentistId }, select: { id: true } });
    if (d) return d.id;
  }
  if (!customer) return null;
  const d = await db.dentist.findUnique({ where: { stripeCustomerId: customer }, select: { id: true } });
  return d?.id ?? null;
}

async function upsertSubscription(sub: Stripe.Subscription) {
  const db = await getDb();
  const customer = customerId(sub.customer);
  const dentistId = await findDentist(customer, sub.metadata?.dentistId);
  if (!dentistId) {
    console.warn("Stripe subscription for unknown practice", sub.id);
    return;
  }
  const item = sub.items.data[0];
  const priceId = item?.price?.id;
  const plan = priceId ? await db.subscriptionPlan.findFirst({ where: { stripePriceId: priceId } }) : null;
  if (!plan) {
    console.warn("Stripe subscription with an unknown price", sub.id, priceId);
    return;
  }
  const data = {
    dentistId,
    planId: plan.id,
    status: mapStripeStatus(sub.status),
    stripeCustomerId: customer,
    currentPeriodStart: fromUnix(item?.current_period_start),
    currentPeriodEnd: fromUnix(item?.current_period_end),
    cancelAtPeriodEnd: sub.cancel_at_period_end,
    canceledAt: fromUnix(sub.canceled_at),
    source: "stripe",
  };
  await db.subscription.upsert({ where: { stripeSubscriptionId: sub.id }, update: data, create: { ...data, stripeSubscriptionId: sub.id } });
  if (customer) await db.dentist.updateMany({ where: { id: dentistId, stripeCustomerId: null }, data: { stripeCustomerId: customer } });
  await db.auditLog.create({
    data: { action: "billing.subscription_synced", entityType: "dentist", entityId: dentistId, metadata: { stripeSubscriptionId: sub.id, status: sub.status, plan: plan.code } },
  });
}

async function upsertInvoice(inv: Stripe.Invoice) {
  const db = await getDb();
  if (!inv.id) return;
  const customer = customerId(inv.customer);
  const dentistId = await findDentist(customer);
  if (!dentistId) return;
  const subRef = inv.parent?.subscription_details?.subscription;
  const stripeSubId = typeof subRef === "string" ? subRef : (subRef?.id ?? null);
  const sub = stripeSubId ? await db.subscription.findUnique({ where: { stripeSubscriptionId: stripeSubId }, select: { id: true } }) : null;
  const data = {
    dentistId,
    subscriptionId: sub?.id ?? null,
    number: inv.number,
    status: inv.status ?? "open",
    amountDueCents: inv.amount_due,
    amountPaidCents: inv.amount_paid,
    currency: inv.currency,
    hostedInvoiceUrl: inv.hosted_invoice_url ?? null,
    periodStart: fromUnix(inv.period_start),
    periodEnd: fromUnix(inv.period_end),
    paidAt: inv.status === "paid" ? (fromUnix(inv.status_transitions?.paid_at) ?? new Date()) : null,
  };
  await db.billingInvoice.upsert({ where: { stripeInvoiceId: inv.id }, update: data, create: { ...data, stripeInvoiceId: inv.id } });
}
