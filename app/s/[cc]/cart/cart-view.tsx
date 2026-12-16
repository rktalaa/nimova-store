"use client";
import Link from "next/link";
import { useCart } from "@/components/cart";
import type { ClientCatalog } from "@/lib/catalog-for-client";
import { totalsFor } from "@/lib/totals";
import { arrivalWindow, money } from "@/lib/money";
import type { SiteOffer } from "@/lib/discount-math";
import { optimized } from "@/lib/img";

export function CartView({ catalog, offer }: { catalog: ClientCatalog; offer?: SiteOffer | null }) {
  const { lines, setQuantity, ready } = useCart();
  if (!ready) return <div className="wrap empty" />;
  const c = catalog.country;
  const { priced, subtotal, shipping, total } = totalsFor(catalog, lines);
  if (!lines.length) return <div className="wrap empty"><h1>Your cart is empty</h1><p><Link className="btn" href="/collections/all">Continue shopping</Link></p></div>;
  const missing = lines.length - priced.length;
  return (
    <div className="wrap"><div className="two">
      <div>
        <h1>Your cart</h1>
        <div className="lines">{priced.map((p) => (
          <div className="line" key={p.handle}>
            {p.image ? <img {...optimized(p.image, "96px")} alt="" /> : <span />}
            <div>
              <Link href={`/products/${p.handle}`} style={{ textDecoration: "none", fontWeight: 500 }}>{p.title}</Link>
              <div style={{ display: "flex", gap: 14, alignItems: "center", marginTop: 8 }}>
                <div className="qty">
                  <button aria-label="Less" onClick={() => setQuantity(p.handle, p.quantity - 1)}>−</button>
                  <span>{p.quantity}</span>
                  <button aria-label="More" onClick={() => setQuantity(p.handle, p.quantity + 1)}>+</button>
                </div>
                <button className="link" onClick={() => setQuantity(p.handle, 0)}>Remove</button>
              </div>
            </div>
            <span className="price">{money(p.price * p.quantity, c.currency)}</span>
          </div>))}
        </div>
        {missing > 0 && <p className="off">{missing === 1 ? "One item isn't" : `${missing} items aren't`} sold in {c.name}, so {missing === 1 ? "it's" : "they're"} left out.</p>}
      </div>
      <aside className="box sum" style={{ alignSelf: "start" }}>
        <h3>Summary</h3>
        {c.enabled ? (<>
          <div><span>Subtotal</span><span>{money(subtotal, c.currency)}</span></div>
          <div><span>Delivery to {c.name}</span><span>{shipping ? money(shipping, c.currency) : "Free"}</span></div>
          {c.freeShippingOver != null && subtotal < c.freeShippingOver && <p className="date" style={{ margin: "4px 0" }}>Add {money(c.freeShippingOver - subtotal, c.currency)} more for free delivery</p>}
          <div className="tot"><span>Total</span><span>{money(total, c.currency)}</span></div>
          <p className="date">Arrives {arrivalWindow(c.tatMinDays, c.tatMaxDays)}</p>
          {offer
            ? <p className="offer-hint">{offer.text} with code <b>{offer.code}</b>. Add it at checkout.</p>
            : <p className="date" style={{ margin: "4px 0" }}>Have a discount code? Add it at checkout.</p>}
          <Link className="btn" href="/checkout" style={{ width: "100%", marginTop: 8 }}>Check out</Link>
        </>) : <p className="off">We don&apos;t ship to {c.name} yet.</p>}
      </aside>
    </div></div>
  );
}
