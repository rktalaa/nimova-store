"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ProductCard, type CardProduct } from "@/components/product-card";
import { useWishlist } from "@/components/wishlist";

type Item = CardProduct & { rating?: { average: number; count: number } };
type Data = { country: { name: string; currency: string; enabled: boolean }; products: Item[] };

const fromUrl = () => {
  const raw = new URLSearchParams(window.location.search).get("items") ?? "";
  return [...new Set(raw.split(",").map((h) => h.trim()).filter((h) => /^[a-z0-9-]{1,120}$/.test(h)))].slice(0, 50);
};

/**
 * The shopper's saved products with today's prices for their country. A link with ?items=a,b shows someone
 * else's list (a gift list) with a button to save it.
 */
export function WishlistView() {
  const w = useWishlist();
  const [shared, setShared] = useState<string[] | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => { const s = fromUrl(); setShared(s.length ? s : []); }, []);
  const handles = shared === null ? null : shared.length ? shared : w.list;
  const key = handles?.join(",") ?? "";
  useEffect(() => {
    if (handles === null) return;
    if (!handles.length) { setData({ country: { name: "", currency: "", enabled: true }, products: [] }); return; }
    let live = true;
    fetch(`/api/products?handles=${encodeURIComponent(key)}`).then((r) => r.json()).then((d: Data) => { if (live) setData(d); }).catch(() => {});
    return () => { live = false; };
  }, [key]);

  const isShared = !!shared?.length;
  const share = async () => {
    const url = `${window.location.origin}/wishlist?items=${w.list.join(",")}`;
    try {
      if (navigator.share) await navigator.share({ title: "My nimova wishlist", url });
      else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    } catch { /* closed or not allowed */ }
  };

  const list = data?.products ?? [];
  return (
    <>
      <div className="wl-head">
        <h1>{isShared ? "A shared wishlist" : "Your wishlist"}</h1>
        {!isShared && w.list.length > 0 && <button type="button" className="btn alt sm" onClick={share}>{copied ? "Link copied" : "Share list"}</button>}
        {isShared && <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn sm" onClick={() => w.addAll(shared!)}>{shared!.every((h) => w.has(h)) ? "Saved to your wishlist" : "Save all to my wishlist"}</button>
          <Link className="btn alt sm" href="/wishlist" onClick={() => setShared([])}>See my own list</Link>
        </span>}
      </div>
      {isShared && <p className="date">Someone shared these products with you. Prices are for {data?.country.name || "your country"}.</p>}
      {!isShared && w.list.length > 0 && <p className="date">Saved on this device. Share the list to send it as a gift list.</p>}
      {data && !data.country.enabled && list.length > 0 && <div className="off"><b>We don&apos;t ship to {data.country.name} yet.</b> Pick another country at the top to see prices.</div>}
      {data === null && handles?.length ? <p className="date">Loading…</p> : null}
      {data && !list.length && (
        <div className="wl-empty">
          <p>{isShared ? "These products aren't in the store any more." : "Nothing saved yet. Tap the heart on any product to keep it here."}</p>
          <Link className="btn" href="/collections/all">Shop all products</Link>
        </div>
      )}
      {list.length > 0 && <div className="grid">{list.map((p) => <ProductCard key={p.id} p={p} currency={data!.country.currency} rating={p.rating} />)}</div>}
    </>
  );
}
