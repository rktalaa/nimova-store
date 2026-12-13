import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AddToCart, Gallery } from "@/components/add-to-cart";
import { ProductCard } from "@/components/product-card";
import { NotShipping } from "@/components/not-shipping";
import { arrivalWindow, money } from "@/lib/money";
import { currentCountry, getProduct, listProducts } from "@/lib/store";
import { stripeReady } from "@/lib/stripe";

type Props = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct(await currentCountry(), (await params).handle);
  return p ? { title: p.title, description: p.lead ?? undefined, openGraph: { images: p.images.map((i) => i.url) } } : {};
}

export default async function ProductPage({ params }: Props) {
  const country = await currentCountry();
  const p = await getProduct(country, (await params).handle);
  if (!p) notFound();
  const others = (await listProducts(country)).filter((x) => x.id !== p.id).slice(0, 3);
  const sellable = country.enabled && p.price != null;
  return (
    <div className="wrap">
      <div className="pdp">
        <Gallery images={p.images} videos={p.videos} title={p.title} />
        <div>
          {p.ageFrom && <span className="tag">{p.ageFrom}</span>}{p.productType && <span className="tag">{p.productType}</span>}
          <h1 style={{ fontSize: "clamp(30px,3.6vw,42px)", marginTop: 12 }}>{p.title}</h1>
          {sellable ? (
            <>
              <p className="price" style={{ fontSize: 24, margin: 0 }}>{money(p.price!, country.currency)}</p>
              <div className="ship">
                <span>Delivery to <b>{country.name}</b>: arrives <b>{arrivalWindow(country.tatMinDays, country.tatMaxDays)}</b></span>
                {country.freeShippingOver != null && <span>Free delivery over {money(country.freeShippingOver, country.currency)}, otherwise {money(country.shippingFee, country.currency)}</span>}
                <span>{stripeReady() ? (country.codEnabled ? "Pay by card, Apple Pay, Google Pay or cash on delivery" : "Pay by card, Apple Pay or Google Pay") : country.codEnabled ? "Pay with cash on delivery" : "Payments open soon"}</span>
              </div>
              <AddToCart handle={p.handle} />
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
      {others.length > 0 && (
        <section className="band" style={{ paddingTop: 0 }}>
          <h2>Pairs well with</h2>
          <div className="grid">{others.map((x) => <ProductCard key={x.id} p={x} currency={country.currency} />)}</div>
        </section>
      )}
    </div>
  );
}
