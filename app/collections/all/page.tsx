import Link from "next/link";
import type { Metadata } from "next";
import { ProductCard } from "@/components/product-card";
import { NotShipping } from "@/components/not-shipping";
import { currentCountry, listProducts } from "@/lib/store";

export const metadata: Metadata = { title: "Shop" };

export default async function Shop({ searchParams }: { searchParams: Promise<{ age?: string }> }) {
  const { age } = await searchParams;
  const country = await currentCountry();
  const all = await listProducts(country);
  const ages = [...new Set(all.map((p) => p.ageFrom).filter(Boolean))] as string[];
  const list = age ? all.filter((p) => p.ageFrom === age) : all;
  return (
    <section className="band"><div className="wrap">
      <h1>Shop</h1>
      <div className="chips">
        <Link href="/collections/all" className={!age ? "on" : ""}>All products</Link>
        {ages.map((a) => <Link key={a} href={`/collections/all?age=${encodeURIComponent(a)}`} className={a === age ? "on" : ""}>From {a}</Link>)}
      </div>
      <NotShipping country={country} />
      <div className="grid">{list.map((p) => <ProductCard key={p.id} p={p} currency={country.currency} />)}</div>
    </div></section>
  );
}
