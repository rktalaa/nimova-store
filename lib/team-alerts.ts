import { and, eq, gt, inArray, isNull, lt, or } from "drizzle-orm";
import { db, t } from "@/db";
import { esc, frame, sendEmail } from "./email";
import { money } from "./money";
import { siteUrl } from "./site";
import type { OrderStatus } from "@/db/schema";
import { stockByProduct } from "./admin-stock";

/**
 * Order alerts to the Nimova team: one email when an order comes in, then a reminder every 6 hours
 * while it is not yet shipped, and once a day while it is with the courier. ORDER_ALERT_TO (comma
 * separated) replaces the list below.
 */
const DEFAULT_TO = ["rk@talaaholdings.com", "uttam@nimovababy.com", "sulochana@nimovababy.com", "anadya@talaabrands.com"];
export const alertRecipients = () => (process.env.ORDER_ALERT_TO?.split(",").map((s) => s.trim()).filter(Boolean)) || DEFAULT_TO;

const STATUS_LABEL: Partial<Record<OrderStatus, string>> = { placed: "New", confirmed: "Confirmed", packed: "Packed", shipped: "Shipped" };
// Orders from before alerts were switched on (test orders) are left out.
const ALERTS_SINCE = new Date("2026-12-13T10:00:00Z");
const NOT_SHIPPED: OrderStatus[] = ["placed", "confirmed", "packed"];
const HOUR = 3_600_000;
// A little early, so an hourly check never slips a reminder by a whole hour.
const EVERY_UNSHIPPED = 6 * HOUR - 20 * 60_000;
const EVERY_SHIPPED = 24 * HOUR - 20 * 60_000;

type Row = typeof t.orders.$inferSelect;
const adminLink = (o: Row) => `https://${process.env.ADMIN_HOST || new URL(siteUrl()).host}/admin/orders/${o.number}`;
const age = (d: Date) => {
  const h = Math.floor((Date.now() - d.getTime()) / HOUR);
  return h < 1 ? "under an hour ago" : h < 48 ? `${h} hours ago` : `${Math.floor(h / 24)} days ago`;
};
const who = (o: Row) => `${o.shippingAddress.firstName} ${o.shippingAddress.lastName}`.trim();
const pay = (o: Row) => (o.paymentMethod === "cod" ? "Cash on delivery" : o.paymentStatus === "paid" ? "Paid by card" : "Awaiting payment");

function line(o: Row) {
  return `<tr><td style="padding:8px 0;border-bottom:1px solid #eee"><a href="${esc(adminLink(o))}" style="color:#151515;font-weight:600">${esc(o.number)}</a><br>
<span style="color:#555;font-size:13px">${esc(who(o))}, ${esc(o.shippingAddress.city)} ${esc(o.country)} · placed ${age(o.createdAt)}</span></td>
<td align="right" style="padding:8px 0;border-bottom:1px solid #eee;font-size:14px">${esc(STATUS_LABEL[o.status] ?? o.status)}<br><span style="color:#555;font-size:13px">${money(o.total, o.currency)}</span></td></tr>`;
}

/** Products in the order whose free stock is now at or below their low stock line, as short lines. Never throws. */
async function lowStockLines(productIds: number[]) {
  try {
    if (!productIds.length) return [];
    const [s, names] = await Promise.all([
      stockByProduct(),
      db().select({ id: t.products.id, title: t.products.title }).from(t.products).where(inArray(t.products.id, productIds)),
    ]);
    return names.flatMap((p) => {
      const st = s.byId.get(p.id);
      if (!st?.low) return [];
      const where = Object.entries(st.cells).filter(([, c]) => c.onHand || c.held).map(([w, c]) => `${w} ${c.free}`).join(", ");
      return [`${p.title}: ${st.total.free} free${where && Object.keys(st.cells).length > 1 ? ` (${where})` : ""}, alert at ${st.lowAt}`];
    });
  } catch (e) {
    console.error("low stock check failed", e);
    return [];
  }
}

/** Delivery instructions and gift details the buyer typed at checkout, as label and text. */
export function orderNotes(o: Pick<Row, "deliveryNote" | "isGift" | "giftNote">): [string, string][] {
  const out: [string, string][] = [];
  if (o.deliveryNote) out.push(["Delivery instructions", o.deliveryNote]);
  if (o.isGift) out.push(["Gift", "Leave the prices and invoice out of the parcel"]);
  if (o.giftNote) out.push(["Gift note", o.giftNote]);
  return out;
}

/** Sends the "new order" alert. Never throws, so checkout can't fail because of it. */
export async function newOrderAlert(orderId: number) {
  try {
    const [o] = await db().select().from(t.orders).where(eq(t.orders.id, orderId));
    if (!o || o.teamAlertedAt) return;
    const items = await db().select().from(t.orderItems).where(eq(t.orderItems.orderId, o.id));
    const list = items.map((i) => `<li>${i.quantity} × ${esc(i.title)}</li>`).join("");
    const notes = orderNotes(o);
    const low = await lowStockLines([...new Set(items.map((i) => i.productId).filter((x): x is number => !!x))]);
    const lowHtml = low.length ? `<p style="margin:16px 0 4px;font-weight:600">Low on stock</p><ul style="padding-left:18px;color:#8a3b12">${low.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : "";
    const html = frame(`New order ${o.number}`, `<p>${esc(who(o))} in ${esc(o.shippingAddress.city)}, ${esc(o.country)} ordered ${money(o.total, o.currency)} (${pay(o)}).</p>
<ul style="padding-left:18px">${list}</ul>${notes.map(([k, v]) => `<p style="margin:6px 0"><b>${esc(k)}:</b> ${esc(v).replace(/\n/g, "<br>")}</p>`).join("")}${lowHtml}
<p><a href="${esc(adminLink(o))}" style="display:inline-block;background:#151515;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none">Open the order</a></p>
<p style="color:#555;font-size:13px">You'll get a reminder every 6 hours until it ships, then once a day until it's delivered.</p>`);
    const text = `New order ${o.number}: ${who(o)}, ${o.shippingAddress.city} ${o.country}, ${money(o.total, o.currency)} (${pay(o)}).\n${items.map((i) => `${i.quantity} x ${i.title}`).join("\n")}\n${notes.map(([k, v]) => `${k}: ${v}\n`).join("")}${low.length ? `\nLow on stock:\n${low.join("\n")}` : ""}\n${adminLink(o)}`;
    const r = await sendEmail({ to: alertRecipients(), template: "team_new_order", subject: `New Nimova order ${o.number}: ${money(o.total, o.currency)}`, html, text });
    if (r.sent) await db().update(t.orders).set({ teamAlertedAt: new Date() }).where(eq(t.orders.id, o.id));
  } catch (e) {
    console.error("order alert failed", e);
  }
}

/** One reminder email covering every order that is due. Safe to call as often as you like. */
export async function sendDueReminders() {
  const now = Date.now();
  const open = await db().select().from(t.orders).where(and(
    inArray(t.orders.status, [...NOT_SHIPPED, "shipped"]),
    gt(t.orders.createdAt, ALERTS_SINCE),
    or(isNull(t.orders.teamAlertedAt), lt(t.orders.teamAlertedAt, new Date(now - EVERY_UNSHIPPED))),
  ));
  const due = open.filter((o) => {
    const last = (o.teamAlertedAt ?? o.createdAt).getTime();
    return now - last >= (o.status === "shipped" ? EVERY_SHIPPED : EVERY_UNSHIPPED) || !o.teamAlertedAt;
  });
  if (!due.length) return { sent: 0 };
  const waiting = due.filter((o) => o.status !== "shipped").sort((a, b) => +a.createdAt - +b.createdAt);
  const out = due.filter((o) => o.status === "shipped").sort((a, b) => +a.createdAt - +b.createdAt);
  const part = (title: string, rows: Row[]) => (rows.length ? `<h2 style="font-size:16px;margin:18px 0 4px">${title}</h2><table width="100%" cellpadding="0" cellspacing="0">${rows.map(line).join("")}</table>` : "");
  const bits = [waiting.length && `${waiting.length} not shipped yet`, out.length && `${out.length} with the courier`].filter(Boolean).join(", ");
  const html = frame("Orders still open", `${part("Not shipped yet", waiting)}${part("With the courier, not delivered yet", out)}
<p style="color:#555;font-size:13px;margin-top:18px">Orders not shipped come up every 6 hours, and orders with the courier once a day, until they're delivered.</p>`);
  const text = [...waiting, ...out].map((o) => `${o.number} · ${STATUS_LABEL[o.status] ?? o.status} · ${who(o)}, ${o.shippingAddress.city} · ${money(o.total, o.currency)} · ${adminLink(o)}`).join("\n");
  const r = await sendEmail({ to: alertRecipients(), template: "team_reminder", subject: `Nimova orders open: ${bits}`, html, text });
  if (!r.sent) return { sent: 0, error: r.error ?? "not sent" };
  await db().update(t.orders).set({ teamAlertedAt: new Date() }).where(inArray(t.orders.id, due.map((o) => o.id)));
  return { sent: due.length };
}
