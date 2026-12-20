import { db, t } from "@/db";
import { listWarehouses } from "./admin-stock";
import { allRoutes } from "./routes";
import { cardsOn } from "./store";
import { stripeReady } from "./stripe";

/**
 * Settings on the Serviceability page that work against each other, per country, in plain words.
 * Nothing here changes data; the page shows these above each country.
 */
export async function serviceWarnings() {
  const [countries, routes, whs, prices, products] = await Promise.all([
    db().select().from(t.countries), allRoutes(), listWarehouses(), db().select().from(t.productPrices),
    db().select({ id: t.products.id, status: t.products.status }).from(t.products),
  ]);
  const active = new Set(products.filter((p) => p.status === "active").map((p) => p.id));
  const out: Record<string, string[]> = {};
  for (const c of countries) {
    const w: string[] = [];
    const mine = routes.filter((r) => r.country === c.code);
    const cards = cardsOn(c);
    const codShown = c.codEnabled && !(c.codUntilCards && cards);
    if (c.enabled && !mine.length && !c.warehouseCode) w.push("Selling here is on, but no warehouse ships here, so orders have nowhere to go.");
    if (mine.length && c.warehouseCode !== mine[0].warehouseCode)
      w.push(`The country's own warehouse (${c.warehouseCode ?? "none"}) isn't the first one in its list (${mine[0].warehouseCode}). Saving this country puts them back in step.`);
    for (const r of mine.length ? mine : c.warehouseCode ? [{ warehouseCode: c.warehouseCode }] : []) {
      const wh = whs.find((x) => x.code === r.warehouseCode);
      if (!wh) w.push(`${r.warehouseCode} isn't a warehouse any more. Pick another one.`);
      else if (!wh.setUp) w.push(`${r.warehouseCode} has no details yet (name, address). Add them in Warehouses so packing slips and couriers have them.`);
      else if (!wh.active) w.push(`${r.warehouseCode} is turned off in Warehouses but still ships here, so orders still go to it.`);
    }
    if (c.codUntilCards && !c.codEnabled) w.push("\"Cash on delivery only until card payments are on\" is ticked but cash on delivery is off, so it does nothing.");
    if (c.codUntilCards && c.codEnabled && cards) w.push("Cash on delivery is ticked, but shoppers don't see it: card payments are on here and \"only until card payments are on\" is ticked. Untick that box to keep cash on delivery.");
    if (c.cardsEnabled && !stripeReady() && c.enabled) w.push("Card payments are switched on here, but Stripe isn't set up on this site, so cards don't show yet.");
    if (c.enabled && !cards && !codShown) w.push("Shoppers here have no way to pay (no cards and no cash on delivery), so checkout says payments open soon.");
    if (c.enabled && !prices.some((p) => p.currency === c.currency && active.has(p.productId))) w.push(`No product on sale has a ${c.currency} price, so nothing can be bought here.`);
    if (c.freeShippingOver != null && c.freeShippingOver <= 0 && c.shippingFee > 0) w.push("Free delivery starts from 0, so the delivery fee is never charged.");
    if (w.length) out[c.code] = w;
  }
  return out;
}
