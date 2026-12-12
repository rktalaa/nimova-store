import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { currentCustomerId } from "@/lib/auth";
import { CheckoutError, checkoutSchema, createOrder } from "@/lib/orders";
import { stripe } from "@/lib/stripe";

export async function POST(req: Request) {
  const parsed = checkoutSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please check your details and try again." }, { status: 400 });
  try {
    const customerId = await currentCustomerId().catch(() => null);
    const order = await createOrder(parsed.data, customerId);
    const next = `/orders/${order.id}?t=${order.publicToken}`;
    if (order.paymentMethod === "cod") return NextResponse.json({ next });

    const intent = await stripe().paymentIntents.create({
      amount: order.total,
      currency: order.currency.toLowerCase(),
      automatic_payment_methods: { enabled: true },
      receipt_email: order.email,
      description: `Nimova order ${order.number}`,
      metadata: { orderId: String(order.id), orderNumber: order.number },
    }, { idempotencyKey: `order-${order.id}` });
    await db().update(t.orders).set({ stripePaymentIntentId: intent.id }).where(eq(t.orders.id, order.id));
    return NextResponse.json({ next, clientSecret: intent.client_secret });
  } catch (e) {
    if (e instanceof CheckoutError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("checkout failed", e);
    return NextResponse.json({ error: "We couldn't start the payment. Please try again." }, { status: 500 });
  }
}
