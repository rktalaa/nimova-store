import { and, asc, count, desc, eq, gte, ilike, inArray, isNotNull, isNull, lt, or, sql, type SQL } from "drizzle-orm";
import { db, t } from "@/db";
import type { OrderStatus } from "@/db/schema";
import { getOrder } from "./orders";
import { releaseHold, restockReturn, takeShipped } from "./admin-stock";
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

export type OrderFilter = { status?: string; q?: string; from?: string; to?: string; country?: string; pay?: string };

/** "cod", "cod_due", "cod_paid", "stripe", "stripe_paid", "stripe_pending", "stripe_failed": how it is paid, and where the payment stands. */
export const PAY_FILTERS: Record<string, string> = {
  cod: "Cash on delivery", cod_due: "Cash to collect", cod_paid: "Cash collected", stripe: "Card", stripe_paid: "Card, paid", stripe_pending: "Card, awaiting payment", stripe_failed: "Card, failed",
};

/** A day typed as 2026-12-14 starts at midnight Dubai time. */
const dubaiDay = (d: string, plus = 0) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  const at = new Date(`${d}T00:00:00+04:00`);
  return Number.isNaN(+at) ? null : new Date(+at + plus * 86_400_000);
};

function orderWhere(f: OrderFilter) {
  const where: SQL[] = [];
  if (f.status && f.status in STATUS_LABEL) where.push(eq(t.orders.status, f.status as OrderStatus));
  if (f.country && /^[A-Z]{2}$/.test(f.country)) where.push(eq(t.orders.country, f.country));
  const from = f.from ? dubaiDay(f.from) : null, to = f.to ? dubaiDay(f.to, 1) : null;
  if (from) where.push(gte(t.orders.createdAt, from));
  if (to) where.push(lt(t.orders.createdAt, to));
  const pay = f.pay ?? "";
  if (pay.startsWith("cod")) where.push(eq(t.orders.paymentMethod, "cod"));
  if (pay.startsWith("stripe")) where.push(eq(t.orders.paymentMethod, "stripe"));
  if (pay === "cod_due") where.push(eq(t.orders.paymentStatus, "cod_due"));
  if (pay === "cod_paid" || pay === "stripe_paid") where.push(eq(t.orders.paymentStatus, "paid"));
  if (pay === "stripe_pending") where.push(eq(t.orders.paymentStatus, "pending"));
  if (pay === "stripe_failed") where.push(eq(t.orders.paymentStatus, "failed"));
  const q = f.q?.trim().slice(0, 100).replace(/[%_]/g, "");
  if (q) {
    const like = `%${q}%`;
    const digits = q.replace(/\D/g, "");
    where.push(or(
      ilike(t.orders.number, like), ilike(t.orders.email, like),
      sql`(${t.orders.shippingAddress}->>'firstName') || ' ' || (${t.orders.shippingAddress}->>'lastName') ilike ${like}`,
      ...(digits.length >= 4 ? [sql`regexp_replace(${t.orders.shippingAddress}->>'phone', '\\D', '', 'g') like ${`%${digits}%`}`] : []),
    )!);
  }
  return where.length ? and(...where) : undefined;
}

export async function listOrders(f: OrderFilter, limit = 200) {
  return db().select().from(t.orders).where(orderWhere(f)).orderBy(desc(t.orders.createdAt)).limit(limit);
}

/** Orders with their items, for the CSV download of a filtered list. */
export async function ordersForExport(f: OrderFilter) {
  const list = await listOrders(f, 5000);
  const items = list.length ? await db().select().from(t.orderItems).where(inArray(t.orderItems.orderId, list.map((o) => o.id))) : [];
  return list.map((o) => ({ ...o, items: items.filter((i) => i.orderId === o.id) }));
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
export async function moveOrder(number: string, to: OrderStatus, extra: { carrier?: string; trackingNumber?: string; trackingUrl?: string; note?: string; restock?: boolean }, by?: string) {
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
  // An open order held stock; cancelling lets it go (the log shows it). Nothing had left the shelf, so on hand stays.
  if (to === "cancelled" && ["placed", "confirmed", "packed"].includes(o.status)) await releaseHold(o.id, o.number, o.warehouseCode, "Cancelled");
  if (to === "returned" && extra.restock) await restockReturn(o.id, o.number, o.warehouseCode);

  let note = extra.note?.trim().slice(0, 500) || null;
  if (to === "returned") note = [note, extra.restock ? "Items put back in stock" : "Items not put back in stock"].filter(Boolean).join(" · ");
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

/** A note on an order. Internal notes are for the team only; customer notes show on the buyer's order page (no email is sent). */
export async function addNote(number: string, note: string, kind: "internal" | "customer", by?: { name: string; email?: string | null }) {
  const o = await orderByNumber(number);
  const text = note.trim().slice(0, 1000);
  if (!o) throw new AdminError("Order not found.");
  if (!text) throw new AdminError("Type the note first.");
  await db().insert(t.orderNotes).values({ orderId: o.id, kind, body: text, byName: by?.name || null, byEmail: by?.email || null });
}

export async function orderNotes(orderId: number) {
  return db().select().from(t.orderNotes).where(eq(t.orderNotes.orderId, orderId)).orderBy(asc(t.orderNotes.createdAt), asc(t.orderNotes.id));
}

/** Changes the courier details of an order that has already shipped (a wrong AWB, a new courier). No email goes out. */
export async function updateTracking(number: string, extra: { carrier: string; trackingNumber?: string; trackingUrl?: string }, by?: string) {
  const o = await orderByNumber(number);
  if (!o) throw new AdminError("Order not found.");
  if (!["shipped", "delivered", "returned"].includes(o.status)) throw new AdminError("Courier details are added when the order is marked shipped.");
  if (!extra.carrier) throw new AdminError("Add the carrier.");
  if (extra.trackingUrl && !/^https:\/\//.test(extra.trackingUrl)) throw new AdminError("The tracking link must start with https://");
  const set = { carrier: extra.carrier, trackingNumber: extra.trackingNumber || null, trackingUrl: extra.trackingUrl || null };
  await db().update(t.orders).set(set).where(eq(t.orders.id, o.id));
  await db().insert(t.orderEvents).values({ orderId: o.id, status: o.status, note: withBy(`Courier details changed: ${set.carrier}${set.trackingNumber ? ` ${set.trackingNumber}` : ""}`, by) });
  return { before: { carrier: o.carrier, trackingNumber: o.trackingNumber, trackingUrl: o.trackingUrl }, after: set };
}

/**
 * Cash on delivery orders the courier has delivered, for matching the cash the courier pays over.
 * By delivery date (the day the order was marked delivered) and courier.
 */
export async function codOrders(f: { from?: string; to?: string; carrier?: string; state?: string }) {
  // Delivered orders, plus returns whose cash had already been collected (a return the courier never delivered had no cash).
  const where: SQL[] = [eq(t.orders.paymentMethod, "cod"), or(eq(t.orders.status, "delivered"), and(eq(t.orders.status, "returned"), isNotNull(t.orders.codCollectedAt)))!];
  if (f.carrier) where.push(eq(t.orders.carrier, f.carrier));
  if (f.state === "due") where.push(isNull(t.orders.codCollectedAt), eq(t.orders.paymentStatus, "cod_due"));
  if (f.state === "collected") where.push(isNotNull(t.orders.codCollectedAt));
  const rows = await db().select({
    id: t.orders.id, number: t.orders.number, country: t.orders.country, currency: t.orders.currency, total: t.orders.total, status: t.orders.status,
    paymentStatus: t.orders.paymentStatus, carrier: t.orders.carrier, trackingNumber: t.orders.trackingNumber, codCollectedAt: t.orders.codCollectedAt,
    createdAt: t.orders.createdAt, name: sql<string>`(${t.orders.shippingAddress}->>'firstName') || ' ' || (${t.orders.shippingAddress}->>'lastName')`,
    deliveredAt: sql<Date | null>`(select max(e.created_at) from order_events e where e.order_id = ${t.orders.id} and e.status = 'delivered')`,
  }).from(t.orders).where(and(...where)).orderBy(desc(t.orders.createdAt)).limit(2000);
  const from = f.from ? dubaiDay(f.from) : null, to = f.to ? dubaiDay(f.to, 1) : null;
  return rows.map((r) => ({ ...r, deliveredAt: r.deliveredAt ? new Date(r.deliveredAt) : null }))
    .filter((r) => { const d = r.deliveredAt ?? r.createdAt; return (!from || d >= from) && (!to || d < to); });
}

export async function codCarriers() {
  const rows = await db().selectDistinct({ c: t.orders.carrier }).from(t.orders).where(and(eq(t.orders.paymentMethod, "cod"), isNotNull(t.orders.carrier)));
  return rows.map((r) => r.c!).filter(Boolean).sort();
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
