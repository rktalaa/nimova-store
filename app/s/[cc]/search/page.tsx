import Link from "next/link";
import type { Metadata } from "next";
import { ProductCard } from "@/components/product-card";
import { SearchBox } from "@/components/header-bits";
import { currentCountry, listProducts, type ProductView } from "@/lib/store";
import { summaries } from "@/lib/reviews";

/** Shows what belongs to the shopper looking, so it is never cached. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

/** Scores a product against every word of the search; 0 means one word didn't match. */
function score(p: ProductView, words: string[]) {
  const title = norm(p.title);
  const rest = norm([p.productType, p.ageFrom, p.sku, p.lead, ...p.tags, ...p.points].filter(Boolean).join(" "));
  let total = 0;
  for (const w of words) {
    const stem = w.length > 3 ? w.replace(/(es|s)$/, "") : w; // bowls -> bowl, dishes -> dish
    if (title.includes(stem)) total += title.startsWith(stem) ? 4 : 3;
    else if (rest.includes(stem)) total += 1;
    else return 0;
  }
  return total;
}

export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const country = await currentCountry();
  const all = await listProducts(country);
  const words = norm(q).split(/\s+/).filter(Boolean);
  const hits = words.length ? all.map((p) => ({ p, s: score(p, words) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.p) : [];
  const ratings = await summaries(all.map((p) => p.id)).catch(() => new Map());
  const types = [...new Set(all.map((p) => p.productType).filter(Boolean))] as string[];
  return (
    <section className="band search-page"><div className="wrap">
      <div className="search-big"><SearchBox /></div>
      {q ? (
        <h1 className="search-h">{hits.length ? `${hits.length} ${hits.length === 1 ? "result" : "results"} for “${q}”` : `Nothing found for “${q}”`}</h1>
      ) : <h1 className="search-h">Search the store</h1>}
      {hits.length > 0 && <div className="grid">{hits.map((p) => <ProductCard key={p.id} p={p} currency={country.currency} rating={ratings.get(p.id)} />)}</div>}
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
