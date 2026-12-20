"use client";
import { Children, useEffect, useMemo, useState } from "react";

/** What the filters need to know about each card, in the same order as the cards. */
export type GridItem = { type: string | null; price: number | null; soldOut: boolean; created: number; stage: string | null; gift: boolean };
export type Stage = { key: string; label: string; sub: string };
type PriceRange = { key: string; min: number; max: number | null };

type F = { type: string; price: string; stock: boolean; sort: string; stage: string; gift: boolean };
const NONE: F = { type: "", price: "", stock: false, sort: "", stage: "", gift: false };
const KEYS = ["type", "price", "stock", "sort", "stage", "gift"] as const;

function readUrl(): F {
  const sp = new URLSearchParams(window.location.search);
  return { type: sp.get("type") ?? "", price: sp.get("price") ?? "", stock: sp.get("stock") === "1", sort: sp.get("sort") ?? "", stage: sp.get("stage") ?? "", gift: sp.get("gift") === "1" };
}
function query(f: F, keep?: URLSearchParams) {
  const sp = new URLSearchParams(keep);
  for (const k of KEYS) sp.delete(k);
  if (f.type) sp.set("type", f.type);
  if (f.price) sp.set("price", f.price);
  if (f.stock) sp.set("stock", "1");
  if (f.sort) sp.set("sort", f.sort);
  if (f.stage) sp.set("stage", f.stage);
  if (f.gift) sp.set("gift", "1");
  const s = sp.toString();
  return s ? `?${s}` : "";
}

/**
 * Category, price, availability and sort for a list of server-rendered product cards. The page stays one cached
 * page per country: filtering and sorting happen here in the browser, and the choices are kept in the address
 * (?type=…&price=…&stock=1&sort=…) so a filtered list can be shared. Each card stays in the page for search engines.
 */
export function ShopGrid({ items, currency, children, stages, ages, age, bestMatch = false }: {
  items: GridItem[]; currency: string; children: React.ReactNode; stages?: Stage[]; // stages: show the "Shop by stage" and Gifts links
  ages?: string[]; age?: string; bestMatch?: boolean;
}) {
  const cards = Children.toArray(children);
  const [f, setF] = useState<F>(NONE);
  useEffect(() => setF(readUrl()), []);
  const apply = (next: F) => {
    setF(next);
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${query(next, new URLSearchParams(window.location.search))}`);
  };

  const types = useMemo(() => [...new Set(items.map((i) => i.type).filter((x): x is string => !!x))].sort(), [items]);
  const ranges = useMemo(() => priceRanges(items.map((i) => i.price).filter((p): p is number => p != null), currency), [items, currency]);
  const fmt = (minor: number) => `${currency} ${new Intl.NumberFormat("en").format(minor / perUnit(currency))}`;

  const range = ranges.find((r) => r.key === f.price);
  const shown = items.map((it, i) => ({ it, i })).filter(({ it }) =>
    (!f.type || it.type === f.type) &&
    (!range || (it.price != null && it.price >= range.min && (range.max == null || it.price < range.max))) &&
    (!f.stock || !it.soldOut) &&
    (!f.stage || it.stage === f.stage) &&
    (!f.gift || it.gift));
  if (f.sort === "price-asc") shown.sort((a, b) => (a.it.price ?? Infinity) - (b.it.price ?? Infinity));
  else if (f.sort === "price-desc") shown.sort((a, b) => (b.it.price ?? -1) - (a.it.price ?? -1));
  else if (f.sort === "newest") shown.sort((a, b) => b.it.created - a.it.created);
  const order = new Map(shown.map((s, n) => [s.i, n]));
  const filtered = f.type || range || f.stock || f.stage || f.gift;
  const stageOn = stages?.find((s) => s.key === f.stage);
  const anyGift = items.some((i) => i.gift);
  const keepHref = (base: string) => { const [path, qs] = base.split("?"); return `${path}${query(f, new URLSearchParams(qs ?? ""))}`; };

  return (
    <>
      {stages && (stages.length > 0 || anyGift) && (
        <nav className="stage-row" aria-label="Shop by stage">
          <span className="stage-h">Shop by stage</span>
          <div className="stage-links">
            {stages.map((s) => (
              <a key={s.key} href={`/collections/all?stage=${s.key}`} className={f.stage === s.key ? "on" : ""} aria-current={f.stage === s.key ? "true" : undefined}
                onClick={(e) => { e.preventDefault(); apply({ ...f, stage: f.stage === s.key ? "" : s.key, gift: false }); }}>
                <b>{s.label}</b><small>{s.sub}</small>
              </a>
            ))}
            {anyGift && (
              <a href="/collections/all?gift=1" className={f.gift ? "on gift" : "gift"} aria-current={f.gift ? "true" : undefined}
                onClick={(e) => { e.preventDefault(); apply({ ...f, gift: !f.gift, stage: "" }); }}>
                <b>Gifts</b><small>Gift ideas</small>
              </a>
            )}
          </div>
        </nav>
      )}
      {ages && ages.length > 0 && (
        <div className="chips">
          <a href={keepHref("/collections/all")} className={!age ? "on" : ""}>All products</a>
          {ages.map((a) => <a key={a} href={keepHref(`/collections/all?age=${encodeURIComponent(a)}`)} className={a === age ? "on" : ""}>From {a}</a>)}
        </div>
      )}
      <div className="filters" role="group" aria-label="Filter and sort">
        {types.length > 1 && (
          <label><span>Category</span>
            <select value={f.type} onChange={(e) => apply({ ...f, type: e.target.value })}>
              <option value="">All</option>
              {types.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </label>
        )}
        {ranges.length > 1 && (
          <label><span>Price</span>
            <select value={f.price} onChange={(e) => apply({ ...f, price: e.target.value })}>
              <option value="">Any</option>
              {ranges.map((r) => <option key={r.key} value={r.key}>{r.max == null ? `${fmt(r.min)} and up` : r.min === 0 ? `Under ${fmt(r.max)}` : `${fmt(r.min)} to ${fmt(r.max)}`}</option>)}
            </select>
          </label>
        )}
        <label><span>Sort</span>
          <select value={f.sort} onChange={(e) => apply({ ...f, sort: e.target.value })}>
            <option value="">{bestMatch ? "Best match" : "Featured"}</option>
            <option value="price-asc">Price, low to high</option>
            <option value="price-desc">Price, high to low</option>
            <option value="newest">Newest</option>
          </select>
        </label>
        <label className="f-check"><input type="checkbox" checked={f.stock} onChange={(e) => apply({ ...f, stock: e.target.checked })} /> In stock only</label>
      </div>
      <p className="f-count" aria-live="polite">
        {stageOn ? `${stageOn.label}: ` : f.gift ? "Gift ideas: " : ""}{shown.length} {shown.length === 1 ? "product" : "products"}
        {filtered ? <> · <button type="button" className="link" onClick={() => apply({ ...NONE, sort: f.sort })}>Clear filters</button></> : null}
      </p>
      <div className="grid">
        {cards.map((c, i) => (
          <div key={i} className="gi" hidden={!order.has(i)} style={order.has(i) ? { order: order.get(i) } : undefined}>{c}</div>
        ))}
      </div>
      {!shown.length && <p className="date">No products match these filters.</p>}
    </>
  );
}

const perUnit = (c: string) => (["KWD", "BHD", "OMR", "JOD"].includes(c) ? 1000 : ["JPY", "KRW"].includes(c) ? 1 : 100);

/** Up to three price bands with round edges, keeping only bands that hold a product. */
export function priceRanges(prices: number[], currency: string): PriceRange[] {
  if (prices.length < 2) return [];
  const per = perUnit(currency);
  const lo = Math.min(...prices) / per, hi = Math.max(...prices) / per;
  if (hi - lo < 1) return [];
  const step = hi >= 1000 ? 100 : hi >= 200 ? 50 : hi >= 50 ? 10 : 5;
  const nice = (v: number) => Math.max(step, Math.round(v / step) * step);
  const edges = [...new Set([nice(lo + (hi - lo) / 3), nice(lo + (2 * (hi - lo)) / 3)])].filter((e) => e > lo && e <= hi).map((e) => e * per);
  const bands: PriceRange[] = [];
  let from = 0;
  for (const e of edges) { bands.push({ key: `${from / per}-${e / per}`, min: from, max: e }); from = e; }
  bands.push({ key: `${from / per}-`, min: from, max: null });
  return bands.filter((b) => prices.some((p) => p >= b.min && (b.max == null || p < b.max)));
}
