import Link from "next/link";
import type { Metadata } from "next";
import { ProductCard } from "@/components/product-card";
import { SearchBox } from "@/components/header-bits";
import { ShopGrid } from "@/components/shop-grid";
import { currentCountry, listProducts } from "@/lib/store";
import { summaries } from "@/lib/reviews";
import { searchProducts } from "@/lib/search";
import { gridItems } from "@/lib/shop-filters";

/** Shows what belongs to the shopper looking, so it is never cached. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const country = await currentCountry();
  const all = await listProducts(country);
  const hits = searchProducts(all, q);
  const ratings = await summaries(all.map((p) => p.id)).catch(() => new Map());
  const types = [...new Set(all.map((p) => p.productType).filter(Boolean))] as string[];
  return (
    <section className="band search-page"><div className="wrap">
      <div className="search-big"><SearchBox /></div>
      {q ? (
        <h1 className="search-h">{hits.length ? `${hits.length} ${hits.length === 1 ? "result" : "results"} for “${q}”` : `Nothing found for “${q}”`}</h1>
      ) : <h1 className="search-h">Search the store</h1>}
      {hits.length > 0 && (
        <ShopGrid key={q} items={gridItems(hits, all)} currency={country.currency} bestMatch>
          {hits.map((p) => <ProductCard key={p.id} p={p} currency={country.currency} rating={ratings.get(p.id)} />)}
        </ShopGrid>
      )}
      {!hits.length && <>
        {types.length > 0 && <>
          <p className="date">{q ? "Try a simpler word, or one of these:" : "Popular:"}</p>
          <div className="chips">{types.map((x) => <Link key={x} href={`/search?q=${encodeURIComponent(x)}`}>{x}</Link>)}</div>
        </>}
        <h2 style={{ marginTop: 24 }}>All products</h2>
        <div className="grid">{all.map((p) => <ProductCard key={p.id} p={p} currency={country.currency} rating={ratings.get(p.id)} />)}</div>
      </>}
    </div></section>
  );
}
