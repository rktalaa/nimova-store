import { cookies } from "next/headers";
import { and, asc, eq, inArray, isNull, or } from "drizzle-orm";
import { db, t } from "@/db";
import { stripeReady } from "./stripe";
import { stockForCountry } from "./routes";

export const COUNTRY_COOKIE = "nimova_country";
export const DEFAULT_COUNTRY = "AE";

export type Country = typeof t.countries.$inferSelect;
export type ProductView = typeof t.products.$inferSelect & {
  images: { url: string; alt: string | null }[];
  price: number | null; // minor units in the shopper's currency, null if not sold there
  compareAt: number | null; // the old price, shown struck through when higher than price
  soldOut: boolean; // counted stock, and none free in any warehouse that ships to the shopper's country
};

/** Whether a country takes card payments now: Stripe is set up and cards are switched on there. */
export const cardsOn = (c: { cardsEnabled: boolean }) => stripeReady() && c.cardsEnabled;

/** Countries for the storefront. codEnabled here is what shoppers get: a country set to
 * "cash on delivery until card payments are on" stops offering it once cards work there (Stripe ready and cards on). */
export async function listCountries() {
  const rows = await db().select().from(t.countries).orderBy(asc(t.countries.sortOrder));
  return rows.map((c) => (c.codUntilCards && cardsOn(c) ? { ...c, codEnabled: false } : c));
}

/** A country by its two-letter code, falling back to the UAE. Shop pages get the code from the address
 * that middleware.ts builds from the shopper's cookie, so they can be made once and cached. */
export async function countryFor(code: string): Promise<Country> {
  const all = await listCountries();
  const c = (code || DEFAULT_COUNTRY).toUpperCase();
  return all.find((x) => x.code === c) ?? all.find((x) => x.code === DEFAULT_COUNTRY) ?? all[0];
}

/** The shopper's country, from their cookie, falling back to the UAE. */
export async function currentCountry(): Promise<Country> {
  return countryFor((await cookies()).get(COUNTRY_COOKIE)?.value ?? DEFAULT_COUNTRY);
}

export async function listProducts(country: Country, handles?: string[]): Promise<ProductView[]> {
  const where = handles?.length
    ? and(eq(t.products.status, "active"), inArray(t.products.handle, handles))
    : eq(t.products.status, "active");
  const rows = await db().select().from(t.products).where(where).orderBy(asc(t.products.sortOrder));
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const [images, prices, stock] = await Promise.all([
    db().select().from(t.productImages).where(inArray(t.productImages.productId, ids)).orderBy(asc(t.productImages.position)),
    db().select().from(t.productPrices).where(and(inArray(t.productPrices.productId, ids), eq(t.productPrices.currency, country.currency))),
    // A stock read that fails must not take the shop down: products then show as on sale, as before.
    stockForCountry(country, ids).catch((e) => { console.error("stock read failed", e); return null; }),
  ]);
  const views = rows.map((p) => ({
    ...p,
    images: images.filter((i) => i.productId === p.id).map(({ url, alt }) => ({ url, alt })),
    price: prices.find((x) => x.productId === p.id)?.amount ?? null,
    compareAt: prices.find((x) => x.productId === p.id)?.compareAt ?? null,
    // Same rule as the cart and checkout: only stock the team has counted can be sold out (lib/routes.ts).
    soldOut: !!stock?.get(p.id)?.soldOut,
  }));
  return handles?.length ? handles.map((h) => views.find((v) => v.handle === h)).filter((v): v is ProductView => !!v) : views;
}

export async function getProduct(country: Country, handle: string) {
  return (await listProducts(country, [handle]))[0] ?? null;
}

/** Shown at this moment: its "show from" time has come and its "show until" time hasn't. */
export const blockLive = (b: { showFrom: Date | null; showUntil: Date | null }, now = new Date()) =>
  (!b.showFrom || b.showFrom <= now) && (!b.showUntil || b.showUntil > now);

/** Blocks for a page; a country's own block replaces the shared one at the same position. Scheduled blocks are
 * picked at render time; shop pages are rebuilt at least every 5 minutes, so they appear or go within 5 minutes. */
export async function pageBlocks(page: string, country: string) {
  const now = new Date();
  const rows = (await db().select().from(t.cmsBlocks)
    .where(and(eq(t.cmsBlocks.page, page), eq(t.cmsBlocks.enabled, true), or(isNull(t.cmsBlocks.country), eq(t.cmsBlocks.country, country))))
    .orderBy(asc(t.cmsBlocks.position))).filter((b) => blockLive(b, now));
  const byPos = new Map<number, (typeof rows)[number]>();
  for (const r of rows) {
    const had = byPos.get(r.position);
    if (!had || (r.country && !had.country)) byPos.set(r.position, r);
  }
  return [...byPos.values()].sort((a, b) => a.position - b.position);
}

/** Delivery fee for a subtotal, in minor units. */
export function shippingFor(country: Country, subtotal: number) {
  if (!subtotal) return 0;
  if (country.freeShippingOver != null && subtotal >= country.freeShippingOver) return 0;
  return country.shippingFee;
}
