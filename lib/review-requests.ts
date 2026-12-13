import { and, eq, gt, inArray, isNull, lt } from "drizzle-orm";
import { db, t } from "@/db";
import { reviewRequestEmail, sendEmail } from "./email";
import { getSetting } from "./settings";
import { siteUrl } from "./site";

const DAY = 86_400_000;

/**
 * Emails buyers once, a few days after delivery, asking for a review. Does nothing while the switch under
 * Reviews > Review requests is off, and leaves out orders delivered before it was switched on.
 */
export async function sendDueReviewRequests() {
  if (!(await getSetting("review_request_emails"))) return { reviewRequests: "off" };
  const sinceIso = await getSetting("review_request_since");
  const since = sinceIso ? new Date(sinceIso) : null;
  if (!since || Number.isNaN(since.getTime())) return { reviewRequests: "off" };
  const days = await getSetting("review_request_days");
  const dueBefore = new Date(Date.now() - days * DAY);
  const from = new Date(Math.max(since.getTime(), Date.now() - 30 * DAY));
  if (dueBefore <= from) return { reviewRequests: 0 };
  const d = db();
  const due = await d.selectDistinct({ id: t.orders.id }).from(t.orders)
    .innerJoin(t.orderEvents, and(eq(t.orderEvents.orderId, t.orders.id), eq(t.orderEvents.status, "delivered")))
    .where(and(eq(t.orders.status, "delivered"), isNull(t.orders.reviewRequestedAt), gt(t.orderEvents.createdAt, from), lt(t.orderEvents.createdAt, dueBefore)))
    .limit(25);
  if (!due.length) return { reviewRequests: 0 };
  const ids = due.map((x) => x.id);
  const [orders, items, reviewed] = await Promise.all([
    d.select().from(t.orders).where(inArray(t.orders.id, ids)),
    d.select({ orderId: t.orderItems.orderId, title: t.orderItems.title }).from(t.orderItems).where(inArray(t.orderItems.orderId, ids)),
    d.selectDistinct({ orderId: t.reviews.orderId }).from(t.reviews).where(inArray(t.reviews.orderId, ids)),
  ]);
  let sent = 0;
  for (const o of orders) {
    // Someone who already left a review doesn't need asking.
    if (reviewed.some((r) => r.orderId === o.id)) {
      await d.update(t.orders).set({ reviewRequestedAt: new Date() }).where(eq(t.orders.id, o.id));
      continue;
    }
    const mail = await reviewRequestEmail({
      number: o.number, firstName: o.shippingAddress.firstName || "there", email: o.email,
      link: `${siteUrl()}/review/${o.id}?t=${o.publicToken}`,
      items: [...new Set(items.filter((i) => i.orderId === o.id).map((i) => i.title))],
    });
    const r = await sendEmail(mail);
    if (r.sent) {
      await d.update(t.orders).set({ reviewRequestedAt: new Date() }).where(eq(t.orders.id, o.id));
      sent++;
    }
  }
  return { reviewRequests: sent };
}
