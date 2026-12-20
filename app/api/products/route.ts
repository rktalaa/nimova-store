import { NextResponse } from "next/server";
import { currentCountry, listProducts } from "@/lib/store";
import { summaries } from "@/lib/reviews";

/** Fresh product cards for a list of handles in the shopper's country (their cookie), for the wishlist page. */
export async function GET(req: Request) {
  const handles = [...new Set((new URL(req.url).searchParams.get("handles") ?? "").split(",").map((h) => h.trim()).filter((h) => /^[a-z0-9-]{1,120}$/.test(h)))].slice(0, 50);
  const country = await currentCountry();
  const list = handles.length ? await listProducts(country, handles) : [];
  const ratings = await summaries(list.map((p) => p.id)).catch(() => new Map());
  return NextResponse.json({
    country: { code: country.code, name: country.name, currency: country.currency, enabled: country.enabled },
    products: list.map((p) => ({
      id: p.id, handle: p.handle, title: p.title, images: p.images.slice(0, 2), ageFrom: p.ageFrom, price: p.price, compareAt: p.compareAt, soldOut: p.soldOut,
      rating: ratings.get(p.id) ? { average: ratings.get(p.id)!.average, count: ratings.get(p.id)!.count } : undefined,
    })),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
