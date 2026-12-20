import type { Metadata } from "next";
import { ProductCard } from "@/components/product-card";
import { NotShipping } from "@/components/not-shipping";
import { ShopGrid } from "@/components/shop-grid";
import { countryFor, listProducts } from "@/lib/store";
import { summaries } from "@/lib/reviews";
import { gridItems, stagesFor } from "@/lib/shop-filters";

export const metadata: Metadata = {
  title: "Shop baby feeding essentials",
  description: "Shop nimova's baby feeding range: stainless steel suction bowls, the 5-piece weaning set and first spoon and fork, with cash on delivery.",
  alternates: { canonical: "/collections/all" },
};

export const revalidate = 300;
export function generateStaticParams() { return []; }

// /collections/all?age=6M%2B arrives here as /collections/all/6M%2B (see middleware.ts), so each filter is cached too.
// Category, price, availability, stage and sort are worked out in the browser over this list (components/shop-grid.tsx).
export default async function Shop({ params }: { params: Promise<{ cc: string; age?: string[] }> }) {
  const { cc, age: ageParts } = await params;
  const age = ageParts?.[0] ? decodeURIComponent(ageParts[0]) : undefined;
  const country = await countryFor(cc);
  const all = await listProducts(country);
  const ages = [...new Set(all.map((p) => p.ageFrom).filter(Boolean))] as string[];
  const list = age ? all.filter((p) => p.ageFrom === age) : all;
  const ratings = await summaries(all.map((p) => p.id)).catch(() => new Map());
  return (
    <section className="band"><div className="wrap">
      <h1>Shop</h1>
      <NotShipping country={country} />
      <ShopGrid items={gridItems(list, all)} currency={country.currency} stages={age ? undefined : stagesFor(all)} ages={ages} age={age}>
        {list.map((p) => <ProductCard key={p.id} p={p} currency={country.currency} rating={ratings.get(p.id)} />)}
      </ShopGrid>
    </div></section>
  );
}
