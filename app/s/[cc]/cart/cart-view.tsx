"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useCart } from "@/components/cart";
import { CodeBox, useSavedDiscount } from "@/components/discount-box";
import type { ClientCatalog } from "@/lib/catalog-for-client";
import { totalsFor } from "@/lib/totals";
import { arrivalWindow, money } from "@/lib/money";
import type { SiteOffer } from "@/lib/discount-math";
import { optimized } from "@/lib/img";

type Product = ClientCatalog["products"][number];

/** Cart links in reminder emails carry the cart as ?items=handle*2,handle*1; this puts those lines back once. */
function useRestoreFromLink(ready: boolean, lines: { handle: string; quantity: number }[], setQuantity: (h: string, q: number) => void, add: (h: string, q?: number) => void) {
  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    const raw = url.searchParams.get("items");
    if (!raw) return;
    for (const part of raw.split(",").slice(0, 30)) {
      const [handle, q] = part.split("*");
      const qty = Math.min(20, Math.max(1, Number(q) || 1));
      if (!/^[a-z0-9-]{1,200}$/.test(handle ?? "")) continue;
      const had = lines.find((l) => l.handle === handle);
      if (!had) add(handle, qty);
      else if (had.quantity < qty) setQuantity(handle, qty);
    }
    url.searchParams.delete("items");
    window.history.replaceState(null, "", url.pathname + url.search);
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
}

export function CartView({ catalog, offer }: { catalog: ClientCatalog; offer?: SiteOffer | null }) {
  const { lines, setQuantity, add, ready, saved, saveForLater, moveToCart, removeSaved } = useCart();
  const c = catalog.country;
  const { rule, setRule, note } = useSavedDiscount(c.code, true);
  useRestoreFromLink(ready, lines, setQuantity, add);
  if (!ready) return <div className="wrap empty" />;
  const { priced, subtotal, discount, discountShort, shipping, total } = totalsFor(catalog, lines, false, rule);
  const find = (h: string) => catalog.products.find((p) => p.handle === h);
  const savedPriced = saved.flatMap((s) => { const p = find(s.handle); return p ? [{ ...p, quantity: s.quantity }] : []; });
  const taken = new Set([...lines, ...saved].map((l) => l.handle));
  const more = catalog.products.filter((p) => !taken.has(p.handle) && !p.soldOut).slice(0, 4);
  const soldOut = priced.filter((p) => p.soldOut);

  const savedList = savedPriced.length > 0 && (
    <section className="cx-saved">
      <h2>Saved for later</h2>
      <div className="lines">{savedPriced.map((p) => (
        <div className="line" key={p.handle}>
          {p.image ? <img {...optimized(p.image, "96px")} alt="" /> : <span />}
          <div>
            <Link href={`/products/${p.handle}`} className="cx-title">{p.title}</Link>
            {p.soldOut && <span className="cx-sold">Sold out</span>}
            <div className="cx-acts">
              <button className="link" onClick={() => moveToCart(p.handle)}>Move to cart</button>
              <button className="link" onClick={() => removeSaved(p.handle)}>Remove</button>
            </div>
          </div>
          <span className="price">{money(p.price, c.currency)}</span>
        </div>))}
      </div>
    </section>
  );
  const alsoLike = more.length > 0 && <AlsoLike products={more} currency={c.currency} onAdd={(h) => add(h)} />;

  if (!lines.length) return (
    <div className="wrap">
      <div className="empty"><h1>Your cart is empty</h1><p><Link className="btn" href="/collections/all">Continue shopping</Link></p></div>
      {savedList}
      {alsoLike}
    </div>
  );
  const missing = lines.length - priced.length;
  const after = subtotal - discount;
  return (
    <div className="wrap"><div className="two">
      <div>
        <div className="cx-head">
          <h1>Your cart</h1>
          <Link href="/collections/all" className="cx-back">← Continue shopping</Link>
        </div>
        <div className="lines">{priced.map((p) => {
          const short = !p.soldOut && p.left != null && p.quantity > p.left;
          return (
            <div className={`line${p.soldOut ? " cx-out" : ""}`} key={p.handle}>
              {p.image ? <img {...optimized(p.image, "96px")} alt="" /> : <span />}
              <div>
                <Link href={`/products/${p.handle}`} className="cx-title">{p.title}</Link>
                {p.soldOut && <span className="cx-sold">Sold out</span>}
                {p.soldOut
                  ? <p className="cx-warn">Sold out for delivery to {c.name}. Remove it or save it for later to check out.</p>
                  : short && <p className="cx-warn">Only {p.left} left. We&apos;ll be in touch if we can&apos;t send them all.</p>}
                <div className="cx-acts">
                  {!p.soldOut && (
                    <div className="qty">
                      <button aria-label="Less" onClick={() => setQuantity(p.handle, p.quantity - 1)}>−</button>
                      <span>{p.quantity}</span>
                      <button aria-label="More" onClick={() => setQuantity(p.handle, p.quantity + 1)}>+</button>
                    </div>
                  )}
                  <button className="link" onClick={() => saveForLater(p.handle)}>Save for later</button>
                  <button className="link" onClick={() => setQuantity(p.handle, 0)}>Remove</button>
                </div>
              </div>
              <span className="price">{money(p.price * p.quantity, c.currency)}</span>
            </div>
          );
        })}
        </div>
        {missing > 0 && <p className="off">{missing === 1 ? "One item isn't" : `${missing} items aren't`} sold in {c.name}, so {missing === 1 ? "it's" : "they're"} left out.</p>}
        {savedList}
      </div>
      <aside className="box sum" style={{ alignSelf: "start" }}>
        <h3>Summary</h3>
        {c.enabled ? (<>
          <div><span>Subtotal</span><span>{money(subtotal, c.currency)}</span></div>
          {discount > 0 && <div><span>Discount ({rule!.code})</span><span>−{money(discount, c.currency)}</span></div>}
          <div><span>Delivery to {c.name}</span><span>{shipping ? money(shipping, c.currency) : "Free"}</span></div>
          {shipping > 0 && c.freeShippingOver != null && after < c.freeShippingOver && <p className="date" style={{ margin: "4px 0" }}>Add {money(c.freeShippingOver - after, c.currency)} more for free delivery</p>}
          <div className="tot"><span>Total</span><span>{money(total, c.currency)}</span></div>
          <p className="date">Arrives {arrivalWindow(c.tatMinDays, c.tatMaxDays)}</p>
          <CodeBox country={c.code} currency={c.currency} rule={rule} setRule={setRule} short={discountShort} offer={offer} saving={discount} note={note} />
          {soldOut.length > 0 && <p className="err" role="alert" style={{ margin: "10px 0 0" }}>{soldOut.length === 1 ? `${soldOut[0].title} is` : `${soldOut.length} items are`} sold out. Remove {soldOut.length === 1 ? "it" : "them"} or save for later to check out.</p>}
          {soldOut.length > 0
            ? <button className="btn" disabled style={{ width: "100%", marginTop: 8 }}>Check out</button>
            : <Link className="btn" href="/checkout" style={{ width: "100%", marginTop: 8 }}>Check out</Link>}
        </>) : <p className="off">We don&apos;t ship to {c.name} yet.</p>}
      </aside>
    </div>
    {alsoLike}
    </div>
  );
}

function AlsoLike({ products, currency, onAdd }: { products: Product[]; currency: string; onAdd: (handle: string) => void }) {
  return (
    <section className="cx-more" aria-labelledby="cx-more-h">
      <h2 id="cx-more-h">You may also like</h2>
      <div className="cx-more-row">{products.map((p) => (
        <div className="cx-card" key={p.handle}>
          <Link href={`/products/${p.handle}`} tabIndex={-1}>{p.image ? <img {...optimized(p.image, "180px")} alt="" /> : <span className="cx-noimg" />}</Link>
          <Link href={`/products/${p.handle}`} className="cx-title">{p.title}</Link>
          <span className="price">{money(p.price, currency)}{p.compareAt != null && p.compareAt > p.price && <s className="cx-was">{money(p.compareAt, currency)}</s>}</span>
          <button className="btn alt sm" onClick={() => onAdd(p.handle)}>Add to cart</button>
        </div>))}
      </div>
    </section>
  );
}
