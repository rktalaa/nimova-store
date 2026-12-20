import { db, t } from "@/db";
import { getSetting } from "./settings";
import { minorPerUnit } from "./money";

/** The currency other prices are worked out from in the rate helper. */
export const BASE = "AED";

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

/**
 * What 1 AED is in each currency the store prices in, as today's prices have it: the middle ratio across products
 * priced in both, else the ratio of the countries' free delivery lines. Used to prefill the rates in the admin.
 */
export async function ratesFromPrices(currencies: string[]) {
  const [prices, countries] = await Promise.all([db().select().from(t.productPrices), db().select().from(t.countries)]);
  const base = new Map(prices.filter((p) => p.currency === BASE && p.amount > 0).map((p) => [p.productId, p.amount / minorPerUnit(BASE)]));
  const baseFree = countries.find((c) => c.currency === BASE && c.freeShippingOver)?.freeShippingOver;
  const out: Record<string, number> = { [BASE]: 1 };
  for (const c of currencies) {
    if (c === BASE) continue;
    const r = median(prices.filter((p) => p.currency === c && p.amount > 0 && base.has(p.productId)).map((p) => p.amount / minorPerUnit(c) / base.get(p.productId)!));
    const free = countries.find((x) => x.currency === c && x.freeShippingOver)?.freeShippingOver;
    const r2 = baseFree && free ? (free / minorPerUnit(c)) / (baseFree / minorPerUnit(BASE)) : null;
    const v = r ?? r2;
    if (v) out[c] = Math.round(v * 10000) / 10000;
  }
  return out;
}

/** The rates the helper uses: the ones saved in the admin, filled in from today's prices where none is saved. */
export async function helperRates(currencies: string[]) {
  const [saved, fromPrices, round] = await Promise.all([getSetting("fx_rates"), ratesFromPrices(currencies), getSetting("fx_round")]);
  const rates: Record<string, number> = { [BASE]: 1 };
  const source: Record<string, "saved" | "prices" | "none"> = {};
  for (const c of currencies) {
    if (c === BASE) continue;
    const s = saved[c];
    if (typeof s === "number" && s > 0) { rates[c] = s; source[c] = "saved"; }
    else if (fromPrices[c]) { rates[c] = fromPrices[c]; source[c] = "prices"; }
    else source[c] = "none";
  }
  return { rates, source, round, fromPrices };
}
