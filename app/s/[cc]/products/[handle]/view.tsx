import Link from "next/link";
import { siteOffer } from "@/lib/discounts";
import { missing } from "@/lib/redirects";
import type { Metadata } from "next";
import { AddToCart, Gallery } from "@/components/add-to-cart";
import { BackInStock } from "@/components/back-in-stock";
import { DeliveryEstimate } from "@/components/delivery-estimate";
import { WishButton } from "@/components/wishlist";
import { getSetting } from "@/lib/settings";
import { ProductCard } from "@/components/product-card";
import { Price } from "@/components/price";
import { NotShipping } from "@/components/not-shipping";
import { minorPerUnit, money } from "@/lib/money";
import { countryFor, getProduct, listProducts } from "@/lib/store";
import { stripeReady } from "@/lib/stripe";
import { productReviews, productSummary, summaries } from "@/lib/reviews";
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

/** Text typed in the admin: a blank line starts a new paragraph, a single line break stays a line break. */
const Paras = ({ text }: { text: string }) => <>{text.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean).map((x, i) => (
  <p key={i}>{x.split("\n").map((l, j) => <span key={j}>{j > 0 && <br />}{l}</span>)}</p>
))}</>;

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
  if (!p) return missing(`/products/${handle}`); // an old address in the redirect list goes to its new home
  // "Pairs well with" shows the products picked in the admin, else the first three others.
  const picked = p.pairsWith.filter((h) => h !== p.handle);
  const [others, summary, list, cutoff] = await Promise.all([
    (picked.length ? listProducts(country, picked) : Promise.resolve([]))
      .then(async (mine) => (mine.length ? mine : (await listProducts(country)).filter((x) => x.id !== p.id).slice(0, 3))),
    productSummary(p.id),
    productReviews(p.id, f),
    getSetting("dispatch_cutoff"),
  ]);
  const ratings = await summaries(others.map((x) => x.id)).catch(() => new Map());
  const ld = {
    "@context": "https://schema.org", "@type": "Product", name: p.title, sku: p.sku, image: p.images.map((i) => abs(i.url)), url: `${siteUrl()}/products/${p.handle}`,
    description: p.lead ?? undefined, brand: { "@type": "Brand", name: "Nimova" },
    ...(country.enabled && p.price != null ? { offers: { "@type": "Offer", price: String(p.price / minorPerUnit(country.currency)), priceCurrency: country.currency, url: `${siteUrl()}/products/${p.handle}`,
      availability: p.soldOut ? "https://schema.org/OutOfStock" : "https://schema.org/InStock" } } : {}),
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
          <div className="pdp-top">
            <span>{p.ageFrom && <span className="tag">{p.ageFrom}</span>}{p.productType && <span className="tag">{p.productType}</span>}</span>
            <WishButton handle={p.handle} title={p.title} className="wish-btn pdp-wish" />
          </div>
          <h1 style={{ fontSize: "clamp(30px,3.6vw,42px)", marginTop: 12 }}>{p.title}</h1>
          <RatingLine s={summary} />
          {sellable ? (
            <>
              <p style={{ margin: "4px 0 0" }}><Price amount={p.price!} was={p.compareAt} currency={country.currency} size="lg" /></p>
              {offer && <p className="pdp-offer"><span className="offer-tag">{offer.code}</span>{offer.text}</p>}
              <div className="ship">
                {!p.soldOut && <span><i aria-hidden>{SHIP_IC.truck}</i><DeliveryEstimate country={country.name} minDays={country.tatMinDays} maxDays={country.tatMaxDays} cutoff={cutoff} /></span>}
                {country.freeShippingOver != null && <span><i aria-hidden>{SHIP_IC.gift}</i><span>Free delivery over {money(country.freeShippingOver, country.currency)}, otherwise {money(country.shippingFee, country.currency)}</span></span>}
                <span><i aria-hidden>{SHIP_IC.cash}</i><span>{stripeReady() && country.cardsEnabled ? (country.codEnabled ? "Pay by card, Apple Pay, Google Pay or cash on delivery" : "Pay by card, Apple Pay or Google Pay") : country.codEnabled ? "Pay with cash on delivery" : "Payments open soon"}</span></span>
              </div>
              {p.soldOut
                ? <BackInStock handle={p.handle} />
                : <AddToCart handle={p.handle} price={<Price amount={p.price!} was={p.compareAt} currency={country.currency} size="sm" />} />}
            </>
          ) : <NotShipping country={country} />}
          <div className="desc" style={{ marginTop: 24 }}>
            {p.lead && <p><b>{p.lead}</b></p>}
            {p.points.length > 0 && <ul>{p.points.map((x) => <li key={x}>{x}</li>)}</ul>}
            {p.body && <p>{p.body}</p>}
            <p className="date">SKU {p.sku}</p>
          </div>
          {(p.sizeGuide || p.materials || p.care || p.faq.length > 0) && (
            <div className="pdp-acc">
              {p.sizeGuide && <details><summary>Size guide</summary><div className="desc"><Paras text={p.sizeGuide} /></div></details>}
              {p.materials && <details><summary>Materials</summary><div className="desc"><Paras text={p.materials} /></div></details>}
              {p.care && <details><summary>Care</summary><div className="desc"><Paras text={p.care} /></div></details>}
              {p.faq.length > 0 && <details><summary>Questions and answers</summary><div className="desc">
                {p.faq.map((x, i) => <div key={i} className="faq-qa"><p><b>{x.q}</b></p><Paras text={x.a} /></div>)}
              </div></details>}
            </div>
          )}
        </div>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <ProductReviews productId={p.id} handle={p.handle} s={summary} list={list} f={f} />
      {others.length > 0 && (
        <section className="band" style={{ paddingTop: 0 }}>
          <h2>Pairs well with</h2>
          <div className="grid rail-m">{others.map((x) => <ProductCard key={x.id} p={x} currency={country.currency} rating={ratings.get(x.id)} />)}</div>
        </section>
      )}
    </div>
  );
}
