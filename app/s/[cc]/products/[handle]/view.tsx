import Link from "next/link";
import { siteOffer } from "@/lib/discounts";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AddToCart, Gallery } from "@/components/add-to-cart";
import { ProductCard } from "@/components/product-card";
import { Price } from "@/components/price";
import { NotShipping } from "@/components/not-shipping";
import { arrivalWindow, money } from "@/lib/money";
import { countryFor, getProduct, listProducts } from "@/lib/store";
import { stripeReady } from "@/lib/stripe";
import { productReviews, productSummary } from "@/lib/reviews";
import { ProductReviews, RatingLine } from "@/components/reviews";
import { siteUrl } from "@/lib/site";
import { productSeo } from "@/lib/seo";

const sic = (d: string) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const SHIP_IC = {
  truck: sic("M3 6h11v10H3zM14 9h4l3 3v4h-7M7.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM17.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z"),
  gift: sic("M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-1.5-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3.5-2-5 1"),
  cash: sic("M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6 10v.01M18 14v.01"),
};

export type ReviewFilter = { sort?: string; stars?: number; photos?: boolean };

const abs = (u: string) => (u.startsWith("/") ? siteUrl() + u : u);

export async function productMetadata(cc: string, handle: string): Promise<Metadata> {
  const p = await getProduct(await countryFor(cc), handle);
  if (!p) return {};
  const seo = productSeo(p); // search title and description set in the admin, else the title and short line
  return {
    title: seo.pageTitle,
    description: seo.description,
    alternates: { canonical: `/products/${p.handle}` },
    openGraph: { type: "website", url: `/products/${p.handle}`, title: seo.title, description: seo.description, images: p.images.slice(0, 4).map((i) => abs(i.url)) },
  };
}

/** The product page, shared by the cached page and the one that shows filtered reviews. */
export async function ProductDetail({ cc, handle, f }: { cc: string; handle: string; f: ReviewFilter }) {
  const country = await countryFor(cc);
  const p = await getProduct(country, handle);
  if (!p) notFound();
  const [others, summary, list] = await Promise.all([
    listProducts(country).then((all) => all.filter((x) => x.id !== p.id).slice(0, 3)),
    productSummary(p.id),
    productReviews(p.id, f),
  ]);
  const ld = {
    "@context": "https://schema.org", "@type": "Product", name: p.title, sku: p.sku, image: p.images.map((i) => abs(i.url)), url: `${siteUrl()}/products/${p.handle}`,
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
                <span><i aria-hidden>{SHIP_IC.cash}</i><span>{stripeReady() && country.cardsEnabled ? (country.codEnabled ? "Pay by card, Apple Pay, Google Pay or cash on delivery" : "Pay by card, Apple Pay or Google Pay") : country.codEnabled ? "Pay with cash on delivery" : "Payments open soon"}</span></span>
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
      <ProductReviews productId={p.id} handle={p.handle} s={summary} list={list} f={f} />
      {others.length > 0 && (
        <section className="band" style={{ paddingTop: 0 }}>
          <h2>Pairs well with</h2>
          <div className="grid rail-m">{others.map((x) => <ProductCard key={x.id} p={x} currency={country.currency} />)}</div>
        </section>
      )}
    </div>
  );
}
