import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { markPaid, markPaymentFailed } from "@/lib/orders";
import { stripe } from "@/lib/stripe";

/** Stripe calls this after a payment. Add it in Stripe at Developers > Webhooks: <site>/api/stripe/webhook */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const sig = req.headers.get("stripe-signature");
  if (!secret || !sig) return NextResponse.json({ error: "not configured" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(await req.text(), sig, secret);
  } catch {
    return NextResponse.json({ error: "bad signature" }, { status: 400 });
  }

  if (event.type === "payment_intent.succeeded" || event.type === "payment_intent.payment_failed") {
    const pi = event.data.object as Stripe.PaymentIntent;
    const orderId = Number(pi.metadata?.orderId);
    if (orderId) {
      if (event.type === "payment_intent.succeeded") await markPaid(orderId, pi.id);
      else await markPaymentFailed(orderId);
    }
  }
  return NextResponse.json({ received: true });
}
