import { stripe } from "./stripe";
import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/db";
import type { Address, OrderStatus } from "@/db/schema";
import { pickRoute, stockForCountry } from "./routes";
import { listCountries } from "./store";
import { arrivalWindow, money } from "./money";
import { applyDiscount } from "./discount-math";
import { findDiscount, redeemDiscount } from "./discounts";
import { orderConfirmationEmail, sendEmail } from "./email";
import { newOrderAlert } from "./team-alerts";
import { siteUrl } from "@/lib/site";
import { addressProblem } from "./address-rules";

/** Longest delivery instructions or gift note, in characters. */
export const NOTE_MAX = 300;
/** A note as typed, tidied: no control characters, no runs of blank lines, empty means none. */
const tidyNote = (s?: string) => {
  const v = (s ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, NOTE_MAX);
  return v || null;
};

export const checkoutSchema = z.object({
  country: z.string().length(2),
  email: z.string().email().max(200),
  paymentMethod: z.enum(["stripe", "cod"]),
  discountCode: z.string().max(40).optional(),
  items: z.array(z.object({ handle: z.string().min(1).max(200), quantity: z.number().int().min(1).max(20) })).min(1).max(30),
  // The "I agree to the Terms of service and Privacy policy" tick box. Checked in createOrder so the shopper gets a clear message.
  acceptTerms: z.boolean().optional(),
  deliveryNote: z.string().max(NOTE_MAX).optional(),
  giftNote: z.string().max(NOTE_MAX).optional(),
  isGift: z.boolean().optional(),
  address: z.object({
    firstName: z.string().min(1).max(80), lastName: z.string().min(1).max(80),
    line1: z.string().min(1).max(200), line2: z.string().max(200).optional(),
    city: z.string().min(1).max(100), region: z.string().max(100).optional(), postcode: z.string().max(20).optional(),
    phone: z.string().min(5).max(30),
  }),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export class CheckoutError extends Error {}

export const STAGES: OrderStatus[] = ["placed", "confirmed", "packed", "shipped", "delivered"];

/** Prices everything on the server from the database; never trusts amounts from the browser. */
export async function createOrder(input: CheckoutInput, customerId: number | null) {
  if (input.acceptTerms !== true) throw new CheckoutError("Please tick the box to agree to our Terms of service and Privacy policy.");
  const country = (await listCountries()).find((c) => c.code === input.country);
  if (!country || !country.enabled) throw new CheckoutError("We don't deliver to that country yet.");
  if (input.paymentMethod === "cod" && !country.codEnabled) throw new CheckoutError("Cash on delivery isn't offered there.");
  if (input.paymentMethod === "stripe" && !country.cardsEnabled) throw new CheckoutError("Card payments aren't offered there yet.");
  const badAddress = addressProblem(country.code, input.address);
  if (badAddress) throw new CheckoutError(badAddress);

  const handles = [...new Set(input.items.map((i) => i.handle))];
  const rows = await db().select().from(t.products).where(and(inArray(t.products.handle, handles), eq(t.products.status, "active")));
  const prices = rows.length
    ? await db().select().from(t.productPrices).where(and(inArray(t.productPrices.productId, rows.map((r) => r.id)), eq(t.productPrices.currency, country.currency)))
    : [];

  const lines = input.items.map((i) => {
    const p = rows.find((r) => r.handle === i.handle);
    const price = p && prices.find((x) => x.productId === p.id);
    if (!p || !price) throw new CheckoutError("Something in your cart isn't available any more.");
    return { productId: p.id, sku: p.sku, title: p.title, unitPrice: price.amount, quantity: i.quantity };
  });

  // Same rule as the cart: only stock the team has counted can be sold out (lib/routes.ts stockForCountry).
  // Fewer units than asked for still goes through, as before; the team sorts that out with the buyer.
  const stock = await stockForCountry(country, lines.map((l) => l.productId)).catch((e) => { console.error("stock check skipped", e); return null; });
  const gone = stock && lines.find((l) => stock.get(l.productId)?.soldOut);
  if (gone) throw new CheckoutError(`${gone.title} is sold out for delivery to ${country.name}. Remove it from your cart to place the order.`);

  const subtotal = lines.reduce((a, l) => a + l.unitPrice * l.quantity, 0);
  let discountCode: string | null = null;
  let d = applyDiscount(null, subtotal);
  if (input.discountCode?.trim()) {
    const found = await findDiscount(input.discountCode, { country: country.code, currency: country.currency, email: input.email, phone: input.address.phone });
    if ("error" in found) throw new CheckoutError(found.error);
    d = applyDiscount(found.rule, subtotal);
    if (d.short > 0) throw new CheckoutError(`Add ${money(d.short, country.currency)} more to use code ${found.rule.code}.`);
    discountCode = found.rule.code;
  }
  const after = subtotal - d.discount;
  // Same rule as lib/totals.ts: free delivery from a code, or once the discounted subtotal reaches the country's threshold.
  const shipping = !subtotal || d.freeShipping || (country.freeShippingOver != null && after >= country.freeShippingOver) ? 0 : country.shippingFee;
  const codFee = input.paymentMethod === "cod" ? country.codFee : 0;
  const total = after + shipping + codFee;
  // Cash orders count the use now; card orders count it once paid (markPaid).
  if (discountCode && input.paymentMethod === "cod" && !(await redeemDiscount(discountCode))) throw new CheckoutError(`Code ${discountCode} has just been fully used.`);
  const route = await pickRoute(country, lines);
  const token = randomBytes(18).toString("base64url");
  const address: Address = { ...input.address, country: country.code };

  const [order] = await db().insert(t.orders).values({
    number: `TMP-${token}`,
    publicToken: token,
    customerId,
    email: input.email.toLowerCase(),
    country: country.code,
    currency: country.currency,
    subtotal, shipping, codFee, total, discountCode, discount: d.discount,
    paymentMethod: input.paymentMethod,
    paymentStatus: input.paymentMethod === "cod" ? "cod_due" : "pending",
    status: input.paymentMethod === "cod" ? "placed" : "pending_payment",
    warehouseCode: route?.warehouseCode ?? country.warehouseCode,
    tatMinDays: route?.tatMinDays ?? country.tatMinDays,
    tatMaxDays: route?.tatMaxDays ?? country.tatMaxDays,
    shippingAddress: address,
    termsAcceptedAt: new Date(),
    deliveryNote: tidyNote(input.deliveryNote),
    giftNote: tidyNote(input.giftNote),
    isGift: input.isGift === true,
  }).returning();

  const number = `NIM${1000 + order.id}`;
  await db().update(t.orders).set({ number }).where(eq(t.orders.id, order.id));
  await db().insert(t.orderItems).values(lines.map((l) => ({ ...l, orderId: order.id })));
  await db().insert(t.orderEvents).values({ orderId: order.id, status: order.status });

  // The checkout is finished, so no cart reminder for it.
  await db().delete(t.checkoutDrafts).where(eq(t.checkoutDrafts.email, order.email)).catch((e) => console.error("draft cleanup failed", e));

  const saved = { ...order, number };
  if (input.paymentMethod === "cod") { await sendConfirmation(saved.id); await newOrderAlert(saved.id); }
  return saved;
}

/** Called by the Stripe webhook once the payment has gone through. Safe to call twice. */
export async function markPaid(orderId: number, paymentIntentId: string) {
  const [order] = await db().select().from(t.orders).where(eq(t.orders.id, orderId));
  if (!order || order.paymentStatus === "paid") return;
  await db().update(t.orders).set({ paymentStatus: "paid", status: "placed", stripePaymentIntentId: paymentIntentId }).where(eq(t.orders.id, orderId));
  if (order.discountCode) await redeemDiscount(order.discountCode); // paid already, so the order stands even if the code just ran out
  await db().insert(t.orderEvents).values({ orderId, status: "placed", note: "Payment received" });
  await sendConfirmation(orderId);
  await newOrderAlert(orderId);
}

/** If the webhook hasn't arrived yet, ask Stripe directly so the shopper's order page is right on return. */
export async function syncPayment(order: { id: number; paymentMethod: string; paymentStatus: string; stripePaymentIntentId: string | null }) {
  if (order.paymentMethod !== "stripe" || order.paymentStatus !== "pending" || !order.stripePaymentIntentId) return false;
  try {
    const pi = await stripe().paymentIntents.retrieve(order.stripePaymentIntentId);
    if (pi.status === "succeeded" && Number(pi.metadata?.orderId) === order.id) { await markPaid(order.id, pi.id); return true; }
  } catch (e) { console.error("payment check failed", e); }
  return false;
}

export async function markPaymentFailed(orderId: number) {
  await db().update(t.orders).set({ paymentStatus: "failed" }).where(and(eq(t.orders.id, orderId), eq(t.orders.paymentStatus, "pending")));
}

export async function getOrder(id: number) {
  const [order] = await db().select().from(t.orders).where(eq(t.orders.id, id));
  if (!order) return null;
  const [items, events] = await Promise.all([
    db().select().from(t.orderItems).where(eq(t.orderItems.orderId, id)),
    db().select().from(t.orderEvents).where(eq(t.orderEvents.orderId, id)).orderBy(asc(t.orderEvents.createdAt)),
  ]);
  return { ...order, items, events };
}

export async function ordersForEmail(email: string) {
  const list = await db().select().from(t.orders).where(eq(t.orders.email, email.toLowerCase())).orderBy(desc(t.orders.createdAt));
  const visible = list.filter((o) => o.status !== "pending_payment");
  if (!visible.length) return [];
  const items = await db().select().from(t.orderItems).where(inArray(t.orderItems.orderId, visible.map((o) => o.id)));
  return visible.map((o) => ({ ...o, items: items.filter((i) => i.orderId === o.id) }));
}

export const paymentLabel = (o: { paymentMethod: string; paymentStatus: string }) =>
  o.paymentMethod === "cod" ? "Cash on delivery" : o.paymentStatus === "paid" ? "Paid" : "Awaiting payment";

export async function sendConfirmation(orderId: number) {
  const o = await getOrder(orderId);
  if (!o) return;
  const site = siteUrl();
  await sendEmail(await orderConfirmationEmail({
    number: o.number, firstName: o.shippingAddress.firstName, email: o.email, currency: o.currency,
    total: o.total, subtotal: o.subtotal, discount: o.discount, discountCode: o.discountCode, shipping: o.shipping, codFee: o.codFee, paymentLabel: paymentLabel(o),
    eta: arrivalWindow(o.tatMinDays ?? 1, o.tatMaxDays ?? 3, o.createdAt),
    link: `${site}/orders/${o.id}?t=${o.publicToken}`,
    items: o.items,
  }));
}
