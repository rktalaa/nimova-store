import { listCountries } from "@/lib/store";
import { money } from "@/lib/money";

/**
 * Live pieces a store page can hold. Writing the marker on a line of its own in the page editor, e.g.
 * [[delivery-rates]], shows the current figures from the admin's settings in its place, so the page never
 * goes out of date when a fee or delivery time changes.
 */
export const MARKERS = { rates: "[[delivery-rates]]" };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** Delivery fee, free delivery, delivery days and cash on delivery for each country the store sells to. */
export async function deliveryRatesTable() {
  const rows = (await listCountries()).filter((c) => c.enabled);
  if (!rows.length) return "";
  const days = (a: number, b: number) => (a === b ? `${a} working day${a === 1 ? "" : "s"}` : `${a} to ${b} working days`);
  return `<table class="rates"><thead><tr><th>Country</th><th>Delivery fee</th><th>Free delivery</th><th>Delivery time</th><th>Cash on delivery</th></tr></thead><tbody>${
    rows.map((c) => `<tr><td>${esc(c.name)}</td><td>${c.shippingFee ? money(c.shippingFee, c.currency) : "Free"}</td><td>${c.freeShippingOver != null ? `On orders over ${money(c.freeShippingOver, c.currency)}` : "No"}</td><td>${days(c.tatMinDays, c.tatMaxDays)}</td><td>${c.codEnabled ? (c.codFee ? `Yes, fee ${money(c.codFee, c.currency)}` : "Yes") : "No"}</td></tr>`).join("")
  }</tbody></table>`;
}

/** Fills in any live markers in a page's HTML. */
export async function fillLive(html: string) {
  if (!html.includes(MARKERS.rates)) return html;
  const table = await deliveryRatesTable();
  return html.replace(/<p>\s*\[\[delivery-rates\]\]\s*<\/p>|\[\[delivery-rates\]\]/g, table);
}
