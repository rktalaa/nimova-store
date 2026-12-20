import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { catalogSetup } from "@/lib/admin-catalog";
import { BASE, helperRates } from "@/lib/fx";
import { RatesForm } from "./rates-form";

export const metadata = { title: "Exchange rates" };
export const dynamic = "force-dynamic";

/** Rates for the product form's "Fill other currencies" button. They only fill boxes; prices change when a product is saved. */
export default async function Rates() {
  await requireAdmin("products");
  const { currencies } = await catalogSetup();
  const h = await helperRates(currencies);
  const others = currencies.filter((c) => c !== BASE);
  return (
    <div className="wrap" style={{ maxWidth: 760 }}>
      <p style={{ marginTop: 20 }}><Link href="/admin/products">← Products</Link></p>
      <h1 style={{ margin: "8px 0" }}>Exchange rates</h1>
      <p className="date">The product form has a button that fills the other currencies from the {BASE} price with these rates, then rounds. It only fills the boxes: nothing changes on the store until the product is saved. Rates not saved here come from today&apos;s prices (the usual ratio between each currency and {BASE} across products), so the button keeps your current pricing.</p>
      {!currencies.includes(BASE) ? <div className="panel"><p style={{ margin: 0 }}>The store has no {BASE} prices, so the helper is off.</p></div> : (
        <RatesForm round={h.round} rows={others.map((c) => ({ c, value: h.source[c] === "saved" ? String(h.rates[c]) : "", fromPrices: h.fromPrices[c] ? String(h.fromPrices[c]) : "", source: h.source[c] }))} base={BASE} />
      )}
    </div>
  );
}
