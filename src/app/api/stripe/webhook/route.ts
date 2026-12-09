import Stripe from "stripe";
import { NextResponse } from "next/server";
import { handleStripeEvent } from "@/server/billing/webhooks";

/**
 * Stripe webhook endpoint: https://<your-site>/api/stripe/webhook
 * Every request's signature is checked with STRIPE_WEBHOOK_SECRET before
 * anything is read, so nobody can fake a payment.
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhooks are not configured." }, { status: 503 });
  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature." }, { status: 400 });

  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await Stripe.webhooks.constructEventAsync(body, signature, secret, undefined, Stripe.createSubtleCryptoProvider());
  } catch {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  try {
    const result = await handleStripeEvent(event);
    return NextResponse.json({ received: true, result });
  } catch (e) {
    console.error("Stripe webhook failed", event.type, e);
    // A 500 makes Stripe retry later.
    return NextResponse.json({ error: "Processing failed." }, { status: 500 });
  }
}
