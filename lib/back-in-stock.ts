import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { backInStockEmail, sendEmail } from "./email";
import { stockFor } from "./routes";
import { getSetting } from "./settings";
import { siteUrl } from "./site";

/** Adds a shopper to a sold-out product's list. Signing up again after an email puts them back on the list. */
export async function joinWaitlist(productId: number, email: string, country: string) {
  await db().insert(t.backInStock).values({ productId, email: email.toLowerCase().trim(), country })
    .onConflictDoUpdate({ target: [t.backInStock.productId, t.backInStock.email, t.backInStock.country], set: { notifiedAt: null, createdAt: new Date() } });
}

/** How many shoppers are still waiting, per product. */
export async function waitlistCounts() {
  const rows = await db().select({ productId: t.backInStock.productId, n: sql<number>`count(*)::int` })
    .from(t.backInStock).where(isNull(t.backInStock.notifiedAt)).groupBy(t.backInStock.productId);
  return new Map(rows.map((r) => [r.productId, r.n]));
}

type Snapshot = Map<string, Map<number, number> | null>; // country -> product -> free stock

/** Free stock, for each country someone is waiting in, of these products. Taken before and after a stock change. */
export async function waitingStock(productIds: number[]): Promise<Snapshot> {
  const out: Snapshot = new Map();
  if (!productIds.length) return out;
  const rows = await db().selectDistinct({ country: t.backInStock.country }).from(t.backInStock)
    .where(and(inArray(t.backInStock.productId, productIds), isNull(t.backInStock.notifiedAt)));
  if (!rows.length) return out;
  const countries = await db().select().from(t.countries).where(inArray(t.countries.code, rows.map((r) => r.country)));
  for (const c of countries) out.set(c.code, await stockFor(c, productIds));
  return out;
}

/**
 * After stock counts are saved: for every product that went from nothing free to some free stock in a country,
 * emails the shoppers waiting there, once. Does nothing while back in stock emails are switched off (they keep waiting).
 * Never throws, so a mail problem can't stop a stock count from saving.
 */
export async function notifyBackInStock(before: Snapshot) {
  try {
    if (!before.size || !(await getSetting("back_in_stock_emails"))) return 0;
    const ids = [...new Set([...before.values()].flatMap((m) => (m ? [...m.keys()] : [])))];
    const after = await waitingStock(ids);
    const d = db();
    let sent = 0;
    for (const [cc, was] of before) {
      const now = after.get(cc);
      if (!was || !now) continue;
      const back = ids.filter((pid) => (was.get(pid) ?? 0) <= 0 && (now.get(pid) ?? 0) > 0);
      if (!back.length) continue;
      const [products, waiting] = await Promise.all([
        d.select({ id: t.products.id, title: t.products.title, handle: t.products.handle, status: t.products.status }).from(t.products).where(inArray(t.products.id, back)),
        d.select().from(t.backInStock).where(and(inArray(t.backInStock.productId, back), eq(t.backInStock.country, cc), isNull(t.backInStock.notifiedAt))).limit(500),
      ]);
      for (const w of waiting) {
        const p = products.find((x) => x.id === w.productId);
        if (!p || p.status !== "active") continue;
        const r = await sendEmail(await backInStockEmail({ email: w.email, product: p.title, link: `${siteUrl()}/products/${p.handle}` }));
        if (r.sent) {
          await d.update(t.backInStock).set({ notifiedAt: new Date() }).where(eq(t.backInStock.id, w.id));
          sent++;
        }
      }
    }
    return sent;
  } catch (e) {
    console.error("[back in stock] emails not sent:", e);
    return 0;
  }
}
