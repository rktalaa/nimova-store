import Link from "next/link";
import { siteOffer } from "@/lib/discounts";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AddToCart, Gallery } from "@/components/add-to-cart";
import { ProductCard } from "@/components/product-card";
import { Price } from "@/components/price";
import { NotShipping } from "@/components/not-shipping";
import { arrivalWindow, money } from "@/lib/money";
import { currentCountry, getProduct, listProducts } from "@/lib/store";
import { stripeReady } from "@/lib/stripe";
import { productReviews, productSummary, reviewLinkFor } from "@/lib/reviews";
import { ProductReviews, RatingLine } from "@/components/reviews";
import { currentCustomerId } from "@/lib/auth";
import { db, t } from "@/db";
import { eq } from "drizzle-orm";
import { siteUrl } from "@/lib/site";

const sic = (d: string) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const SHIP_IC = {
  truck: sic("M3 6h11v10H3zM14 9h4l3 3v4h-7M7.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM17.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z"),
  gift: sic("M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-1.5-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3.5-2-5 1"),
  cash: sic("M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6 10v.01M18 14v.01"),
};

type Props = { params: Promise<{ handle: string }>; searchParams: Promise<{ sort?: string; stars?: string; photos?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct(await currentCountry(), (await params).handle);
  return p ? { title: p.title, description: p.lead ?? undefined, openGraph: { images: p.images.map((i) => i.url) } } : {};
}

/** Who is looking, and whether they can review this product. Never fails the page. */
async function writeState(productId: number) {
  try {
    const id = await currentCustomerId();
    if (!id) return { bought: false, signedIn: false };
    const [me] = await db().select({ email: t.customers.email }).from(t.customers).where(eq(t.customers.id, id));
    if (!me) return { bought: false, signedIn: false };
    return { ...(await reviewLinkFor(me.email, productId)), signedIn: true };
  } catch {
    return { bought: false, signedIn: false };
  }
}

export default async function ProductPage({ params, searchParams }: Props) {
  const country = await currentCountry();
  const [{ handle }, sp] = await Promise.all([params, searchParams]);
  const p = await getProduct(country, handle);
  if (!p) notFound();
  const f = { sort: sp.sort, stars: Number(sp.stars) || undefined, photos: sp.photos === "1" || undefined };
  const [others, summary, list, write] = await Promise.all([
    listProducts(country).then((all) => all.filter((x) => x.id !== p.id).slice(0, 3)),
    productSummary(p.id),
    productReviews(p.id, f),
    writeState(p.id),
  ]);
  const ld = {
    "@context": "https://schema.org", "@type": "Product", name: p.title, sku: p.sku, image: p.images.map((i) => (i.url.startsWith("/") ? siteUrl() + i.url : i.url)),
    description: p.lead ?? undefined, brand: { "@type": "Brand", name: "Nimova" },
    ...(summary.count ? { aggregateRating: { "@type": "AggregateRating", ratingValue: summary.average.toFixed(1), reviewCount: summary.count, bestRating: 5, worstRating: 1 } } : {}),
  };
  const sellable = country.enabled && p.price != null;
  const offer = sellable ? await siteOffer(country.code, country.currency) : null;
  return (
    <div className="wrap">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span aria-hidden>/</span><Link href="/collections/all">Shop</Link><span aria-hidden>/</span><span aria-current="page">{p.title}</span></nav>
      <div className="pdp">
        <Gallery images={p.images} videos={p.videos} title={p.title} />
        <div>
          {p.ageFrom && <span className="tag">{p.ageFrom}</span>}{p.productType && <span className="tag">{p.productType}</span>}
          <h1 style={{ fontSize: "clamp(30px,3.6vw,42px)", marginTop: 12 }}>{p.title}</h1>
          <RatingLine s={summary} />
          {sellable ? (
            <>
              <p style={{ margin: "4px 0 0" }}><Price amount={p.price!} was={p.compareAt} currency={country.currency} size="lg" /></p>
              {offer && <p className="pdp-offer"><span className="offer-tag">{offer.code}</span>{offer.text}</p>}
              <div className="ship">
                <span><i aria-hidden>{SHIP_IC.truck}</i><span>Delivery to <b>{country.name}</b>: arrives <b>{arrivalWindow(country.tatMinDays, country.tatMaxDays)}</b></span></span>
                {country.freeShippingOver != null && <span><i aria-hidden>{SHIP_IC.gift}</i><span>Free delivery over {money(country.freeShippingOver, country.currency)}, otherwise {money(country.shippingFee, country.currency)}</span></span>}
                <span><i aria-hidden>{SHIP_IC.cash}</i><span>{stripeReady() ? (country.codEnabled ? "Pay by card, Apple Pay, Google Pay or cash on delivery" : "Pay by card, Apple Pay or Google Pay") : country.codEnabled ? "Pay with cash on delivery" : "Payments open soon"}</span></span>
              </div>
              <AddToCart handle={p.handle} price={<Price amount={p.price!} was={p.compareAt} currency={country.currency} size="sm" />} />
            </>
          ) : <NotShipping country={country} />}
          <div className="desc" style={{ marginTop: 24 }}>
            {p.lead && <p><b>{p.lead}</b></p>}
            {p.points.length > 0 && <ul>{p.points.map((x) => <li key={x}>{x}</li>)}</ul>}
            {p.body && <p>{p.body}</p>}
            <p className="date">SKU {p.sku}</p>
          </div>
        </div>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <ProductReviews handle={p.handle} s={summary} list={list} f={f} write={write} />
      {others.length > 0 && (
        <section className="band" style={{ paddingTop: 0 }}>
          <h2>Pairs well with</h2>
          <div className="grid rail-m">{others.map((x) => <ProductCard key={x.id} p={x} currency={country.currency} />)}</div>
        </section>
      )}
    </div>
  );
}
