import { and, eq, gt, gte, isNull, lt, ne, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { cartReminderEmail, sendEmail } from "./email";
import { getSetting } from "./settings";
import { siteUrl } from "./site";
import { countryFor, listProducts } from "./store";
import { optedOut, unsubscribeHeaders, unsubscribePage } from "./marketing";

const HOUR = 3_600_000;
/** How long after the shopper last touched checkout the reminder goes. */
export const REMIND_AFTER_HOURS = 2;
/** Checkouts older than this get no reminder (a late email reads oddly). */
const TOO_OLD = 48 * HOUR;
/** Drafts are deleted after this, sent or not. */
const KEEP = 30 * 24 * HOUR;

/**
 * One email to shoppers who typed their email at checkout but placed no order within 2 hours, with a link that
 * puts their cart back. Does nothing while cart reminders are switched off under Emails, leaves out checkouts
 * started before they were switched on, people who unsubscribed, and anyone who has ordered since.
 */
export async function sendDueCartReminders() {
  const d = db();
  const now = Date.now();
  await d.delete(t.checkoutDrafts).where(lt(t.checkoutDrafts.updatedAt, new Date(now - KEEP)));
  if (!(await getSetting("abandoned_checkout_emails"))) return { cartReminders: "off" };
  const sinceIso = await getSetting("abandoned_checkout_since");
  const since = sinceIso ? new Date(sinceIso) : null;
  if (!since || Number.isNaN(since.getTime())) return { cartReminders: "off" };
  const from = new Date(Math.max(since.getTime(), now - TOO_OLD));
  const due = await d.select().from(t.checkoutDrafts).where(and(
    isNull(t.checkoutDrafts.remindedAt),
    lt(t.checkoutDrafts.updatedAt, new Date(now - REMIND_AFTER_HOURS * HOUR)),
    gt(t.checkoutDrafts.updatedAt, from),
  )).limit(25);
  let sent = 0;
  for (const draft of due) {
    const done = () => d.update(t.checkoutDrafts).set({ remindedAt: new Date() }).where(eq(t.checkoutDrafts.email, draft.email));
    try {
      // Ordered since (any order but an unpaid card one), or asked for no marketing emails: nothing to send.
      const [ordered] = await d.select({ id: t.orders.id }).from(t.orders).where(and(
        eq(t.orders.email, draft.email), gte(t.orders.createdAt, draft.createdAt), ne(t.orders.status, "pending_payment"),
      )).limit(1);
      if (ordered) { await d.delete(t.checkoutDrafts).where(eq(t.checkoutDrafts.email, draft.email)); continue; }
      if (await optedOut(draft.email)) { await done(); continue; }
      const country = await countryFor(draft.country);
      const products = await listProducts(country, draft.items.map((i) => i.handle));
      const items = draft.items.flatMap((i) => {
        const p = products.find((x) => x.handle === i.handle && x.price != null);
        return p ? [{ handle: p.handle, title: p.title, quantity: i.quantity, image: absolute(p.images[0]?.url) }] : [];
      });
      if (!items.length) { await done(); continue; }
      const link = `${siteUrl()}/cart?items=${items.map((i) => `${i.handle}*${i.quantity}`).join(",")}`;
      const r = await sendEmail(await cartReminderEmail({
        email: draft.email, firstName: draft.firstName || "there", link, items,
        unsubscribe: unsubscribePage(draft.email), headers: unsubscribeHeaders(draft.email),
      }));
      if (r.sent) { await done(); sent++; }
    } catch (e) {
      console.error("cart reminder failed", draft.email, e);
    }
  }
  return { cartReminders: sent };
}

const absolute = (url?: string | null) => (!url ? null : url.startsWith("/") ? `${siteUrl()}${url}` : url);

/** Counts for the admin Emails page. */
export async function draftCounts() {
  const [row] = await db().select({
    waiting: sql<number>`count(*) filter (where ${t.checkoutDrafts.remindedAt} is null)::int`,
    reminded: sql<number>`count(*) filter (where ${t.checkoutDrafts.remindedAt} is not null)::int`,
  }).from(t.checkoutDrafts);
  return row ?? { waiting: 0, reminded: 0 };
}
