import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db, t } from "@/db";

export type Review = typeof t.reviews.$inferSelect;
export type ReviewSort = "helpful" | "newest" | "highest" | "lowest";
export const SORTS: { key: ReviewSort; label: string }[] = [
  { key: "helpful", label: "Most helpful" },
  { key: "newest", label: "Newest" },
  { key: "highest", label: "Highest rating" },
  { key: "lowest", label: "Lowest rating" },
];

export const REJECT_REASONS = [
  "About the delivery or the seller, not the product",
  "Offensive or abusive language",
  "Shares personal details",
  "Advertising, links or spam",
  "Not about this product",
  "Not a genuine experience",
] as const;

/** Why a review should get a closer look before it goes live. Shown to moderators, never to shoppers. */
export function reviewFlags(text: string) {
  const f: string[] = [];
  if (/https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|ae|sa|io|co|me|ly)\b/i.test(text)) f.push("link");
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(text)) f.push("email address");
  if (/(\+?\d[\s-]?){8,}/.test(text)) f.push("phone number");
  if (/\b(f+u+c+k|shit|bitch|bastard|asshole|idiot|stupid|scam|fraud|fake)\b/i.test(text)) f.push("strong words");
  if (/\b(amazon|noon|namshi|mumzworld|cheaper|discount code|promo code|coupon)\b/i.test(text)) f.push("mentions another shop or price");
  return f;
}

/** "Sara Ahmed" becomes "Sara A." so a full surname isn't shown. */
export function displayName(first?: string | null, last?: string | null) {
  const f = (first ?? "").trim(), l = (last ?? "").trim();
  if (!f && !l) return "Nimova customer";
  return [f || l, f && l ? `${l[0].toUpperCase()}.` : ""].filter(Boolean).join(" ");
}

export type Summary = {
  count: number; average: number; reviews: number; photos: number;
  stars: [number, number, number, number, number]; // count of 1..5 stars
  quality: number | null; value: number | null; recommend: number | null; // averages; recommend is a percentage
};
const EMPTY: Summary = { count: 0, average: 0, reviews: 0, photos: 0, stars: [0, 0, 0, 0, 0], quality: null, value: null, recommend: null };

/** Approved ratings for one product, worked out for the summary at the top of its reviews. */
export async function productSummary(productId: number): Promise<Summary> {
  return (await summaries([productId])).get(productId) ?? EMPTY;
}

/** Summaries for many products at once (for product cards). */
export async function summaries(productIds: number[]) {
  const out = new Map<number, Summary>();
  if (!productIds.length) return out;
  const rows = await db().select({
    productId: t.reviews.productId, rating: t.reviews.rating, quality: t.reviews.quality, value: t.reviews.value,
    recommend: t.reviews.recommend, body: t.reviews.body, photos: t.reviews.photos,
  }).from(t.reviews).where(and(inArray(t.reviews.productId, productIds), eq(t.reviews.status, "approved")));
  for (const id of productIds) {
    const r = rows.filter((x) => x.productId === id);
    if (!r.length) continue;
    const avg = (xs: (number | null)[]) => {
      const v = xs.filter((x): x is number => x != null);
      return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
    };
    const stars: Summary["stars"] = [0, 0, 0, 0, 0];
    for (const x of r) stars[Math.min(5, Math.max(1, x.rating)) - 1]++;
    const rec = r.filter((x) => x.recommend != null);
    out.set(id, {
      count: r.length,
      average: avg(r.map((x) => x.rating)) ?? 0,
      reviews: r.filter((x) => x.body).length,
      photos: r.filter((x) => x.photos.length).length,
      stars,
      quality: avg(r.map((x) => x.quality)),
      value: avg(r.map((x) => x.value)),
      recommend: rec.length >= 3 ? Math.round((rec.filter((x) => x.recommend).length / rec.length) * 100) : null,
    });
  }
  return out;
}

/** Approved reviews for a product, sorted and filtered the way the shopper picked. */
export async function productReviews(productId: number, o: { sort?: string; stars?: number; photos?: boolean; limit?: number } = {}) {
  const where = [eq(t.reviews.productId, productId), eq(t.reviews.status, "approved")];
  if (o.stars && o.stars >= 1 && o.stars <= 5) where.push(eq(t.reviews.rating, o.stars));
  if (o.photos) where.push(sql`jsonb_array_length(${t.reviews.photos}) > 0`);
  // Reviews with words come before bare star ratings, whatever the sort.
  const hasWords = sql`(case when coalesce(${t.reviews.body}, '') <> '' or jsonb_array_length(${t.reviews.photos}) > 0 then 0 else 1 end)`;
  const order = o.sort === "newest" ? [desc(t.reviews.createdAt)]
    : o.sort === "highest" ? [desc(t.reviews.rating), desc(t.reviews.createdAt)]
    : o.sort === "lowest" ? [asc(t.reviews.rating), desc(t.reviews.createdAt)]
    : [desc(t.reviews.helpful), desc(t.reviews.createdAt)];
  return db().select().from(t.reviews).where(and(...where)).orderBy(asc(hasWords), ...order).limit(o.limit ?? 50);
}

/** The order items a buyer can still review: delivered orders only, one review per product per order. */
export async function reviewableItems(orderId: number) {
  const [o] = await db().select().from(t.orders).where(eq(t.orders.id, orderId));
  if (!o) return null;
  const items = await db().select({
    productId: t.orderItems.productId, title: t.orderItems.title, handle: t.products.handle,
  }).from(t.orderItems).leftJoin(t.products, eq(t.products.id, t.orderItems.productId)).where(eq(t.orderItems.orderId, orderId));
  const ids = [...new Set(items.map((i) => i.productId).filter((x): x is number => x != null))];
  const [done, images, feedback] = await Promise.all([
    db().select().from(t.reviews).where(eq(t.reviews.orderId, orderId)),
    ids.length ? db().select().from(t.productImages).where(inArray(t.productImages.productId, ids)).orderBy(asc(t.productImages.position)) : [],
    db().select().from(t.orderFeedback).where(eq(t.orderFeedback.orderId, orderId)),
  ]);
  const products = ids.map((id) => {
    const i = items.find((x) => x.productId === id)!;
    return { productId: id, title: i.title, handle: i.handle, image: images.find((m) => m.productId === id)?.url ?? null, review: done.find((r) => r.productId === id) ?? null };
  });
  return { order: o, products, feedback: feedback[0] ?? null };
}

/** For a signed-in shopper on a product page: the delivered order they can review this product from, if any. */
export async function reviewLinkFor(customerEmail: string, productId: number) {
  const rows = await db().select({ id: t.orders.id, token: t.orders.publicToken, reviewed: t.reviews.id })
    .from(t.orders)
    .innerJoin(t.orderItems, and(eq(t.orderItems.orderId, t.orders.id), eq(t.orderItems.productId, productId)))
    .leftJoin(t.reviews, and(eq(t.reviews.orderId, t.orders.id), eq(t.reviews.productId, productId)))
    .where(and(eq(t.orders.email, customerEmail.toLowerCase()), eq(t.orders.status, "delivered")))
    .orderBy(desc(t.orders.createdAt));
  if (!rows.length) return { bought: false as const };
  const open = rows.find((r) => !r.reviewed);
  return open ? { bought: true as const, link: `/review/${open.id}?t=${open.token}` } : { bought: true as const, reviewed: true };
}

export const average = (xs: (number | null | undefined)[]) => {
  const v = xs.filter((x): x is number => typeof x === "number");
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};
