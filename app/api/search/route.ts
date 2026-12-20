import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { searchProducts } from "@/lib/search";

/** Suggestions while typing in the search box: matching product titles only, best first. */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ items: [] });
  const all = await db().select({
    handle: t.products.handle, title: t.products.title, productType: t.products.productType, ageFrom: t.products.ageFrom,
    sku: t.products.sku, lead: t.products.lead, tags: t.products.tags, points: t.products.points,
  }).from(t.products).where(eq(t.products.status, "active")).orderBy(asc(t.products.sortOrder));
  const items = searchProducts(all, q).slice(0, 6).map(({ handle, title }) => ({ handle, title }));
  return NextResponse.json({ items }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
}
