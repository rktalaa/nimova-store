import { and, count, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { db, t } from "@/db";
import type { OrderStatus } from "@/db/schema";
import { getOrder } from "./orders";
import { takeShipped } from "./admin-stock";
import { orderUpdateEmail, sendEmail, type UpdateKind } from "./email";
import { siteUrl } from "@/lib/site";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Awaiting payment", placed: "New", confirmed: "Confirmed", packed: "Packed",
  shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled", returned: "Returned",
};

/** Where an order can go next from each stage. */
export const NEXT: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["cancelled"],
  placed: ["confirmed", "cancelled"],
  confirmed: ["packed", "cancelled"],
  packed: ["shipped", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};

export const ACTION_LABEL: Record<OrderStatus, string> = {
  pending_payment: "", placed: "", confirmed: "Confirm", packed: "Mark packed", shipped: "Mark shipped",
  delivered: "Mark delivered", cancelled: "Cancel order", returned: "Mark returned",
};

const EMAILED: OrderStatus[] = ["shipped", "delivered", "cancelled", "returned"];

/** Adds who did it to a timeline line. */
const withBy = (note: string | null, by?: string) => (by ? [note, `by ${by}`].filter(Boolean).join(" · ") : note);

export async function listOrders(opts: { status?: string; q?: string }) {
  const where: SQL[] = [];
  if (opts.status && opts.status in STATUS_LABEL) where.push(eq(t.orders.status, opts.status as OrderStatus));
  const q = opts.q?.trim().slice(0, 100);
  if (q) where.push(or(ilike(t.orders.number, `%${q}%`), ilike(t.orders.email, `%${q}%`))!);
  return db().select().from(t.orders).where(where.length ? and(...where) : undefined).orderBy(desc(t.orders.createdAt)).limit(200);
}

export async function statusCounts() {
  const rows = await db().select({ status: t.orders.status, n: count() }).from(t.orders).groupBy(t.orders.status);
  return Object.fromEntries(rows.map((r) => [r.status, Number(r.n)])) as Partial<Record<OrderStatus, number>>;
}

export async function orderByNumber(number: string) {
  const [row] = await db().select({ id: t.orders.id }).from(t.orders).where(eq(t.orders.number, number));
  return row ? getOrder(row.id) : null;
}

export class AdminError extends Error {}

/** Moves an order to its next stage, records it on the timeline and emails the buyer where it matters. */
export async function moveOrder(number: string, to: OrderStatus, extra: { carrier?: string; trackingNumber?: string; trackingUrl?: string; note?: string }, by?: string) {
  const o = await orderByNumber(number);
  if (!o) throw new AdminError("Order not found.");
  if (!NEXT[o.status].includes(to)) throw new AdminError(`An order that is ${STATUS_LABEL[o.status].toLowerCase()} can't be marked ${STATUS_LABEL[to].toLowerCase()}.`);
  if (to === "shipped" && !extra.carrier) throw new AdminError("Add the carrier before marking it shipped.");
  if (extra.trackingUrl && !/^https:\/\//.test(extra.trackingUrl)) throw new AdminError("The tracking link must start with https://");

  const set: Partial<typeof t.orders.$inferInsert> = { status: to };
  if (to === "shipped") Object.assign(set, { carrier: extra.carrier, trackingNumber: extra.trackingNumber || null, trackingUrl: extra.trackingUrl || null });
  if (to === "cancelled" && o.paymentMethod === "cod") set.paymentStatus = "cancelled";
  // Only moves if nobody else changed it meanwhile.
  const moved = await db().update(t.orders).set(set).where(and(eq(t.orders.id, o.id), eq(t.orders.status, o.status))).returning({ id: t.orders.id });
  if (!moved.length) throw new AdminError("Someone else just changed this order. Reload and try again.");
  if (to === "shipped") await takeShipped(o.id, o.number, o.warehouseCode);

  let note = extra.note?.trim().slice(0, 500) || null;
  if (EMAILED.includes(to)) {
    const site = siteUrl();
    const r = await sendEmail(await orderUpdateEmail(to as UpdateKind, {
      number: o.number, firstName: o.shippingAddress.firstName, email: o.email,
      link: `${site}/orders/${o.id}?t=${o.publicToken}`,
      carrier: set.carrier ?? o.carrier, trackingNumber: set.trackingNumber ?? o.trackingNumber, trackingUrl: set.trackingUrl ?? o.trackingUrl,
      paidByCard: o.paymentMethod === "stripe" && o.paymentStatus === "paid",
    }));
    note = [note, r.sent ? "Customer emailed" : "Customer email not sent (no email key yet)"].filter(Boolean).join(" · ");
  }
  note = withBy(note, by);
  await db().insert(t.orderEvents).values({ orderId: o.id, status: to, note });
}

export async function markCashCollected(number: string, by?: string) {
  const o = await orderByNumber(number);
  if (!o) throw new AdminError("Order not found.");
  if (o.paymentMethod !== "cod" || o.paymentStatus !== "cod_due") throw new AdminError("This order has no cash to collect.");
  await db().update(t.orders).set({ paymentStatus: "paid", codCollectedAt: new Date() }).where(eq(t.orders.id, o.id));
  await db().insert(t.orderEvents).values({ orderId: o.id, status: o.status, note: withBy("Cash collected", by) });
}

export async function addNote(number: string, note: string, by?: string) {
  const o = await orderByNumber(number);
  const text = note.trim().slice(0, 500);
  if (!o || !text) return;
  await db().insert(t.orderEvents).values({ orderId: o.id, status: o.status, note: withBy(`Note: ${text}`, by) });
}

/** Moves an order to another warehouse before it ships, taking that warehouse's delivery days for the country. */
export async function setOrderWarehouse(number: string, code: string, by?: string) {
  const o = await orderByNumber(number);
  if (!o) throw new AdminError("Order not found.");
  if (!["pending_payment", "placed", "confirmed", "packed"].includes(o.status)) throw new AdminError("The warehouse can only change before the order ships.");
  const wh = code.trim().toUpperCase();
  if (!wh || wh === o.warehouseCode) return;
  const [route] = await db().select().from(t.shipRoutes).where(and(eq(t.shipRoutes.country, o.country), eq(t.shipRoutes.warehouseCode, wh)));
  await db().update(t.orders).set({
    warehouseCode: wh,
    ...(route ? { tatMinDays: route.tatMinDays, tatMaxDays: route.tatMaxDays } : {}),
  }).where(eq(t.orders.id, o.id));
  await db().insert(t.orderEvents).values({ orderId: o.id, status: o.status, note: withBy(`Ships from ${wh} (was ${o.warehouseCode ?? "not set"})`, by) });
}
