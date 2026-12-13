/** The part of a discount code that the cart and checkout need. Shared by the browser and the server so totals match. */
export type DiscountRule = {
  code: string;
  kind: "percent" | "fixed" | "free_shipping";
  value: number; // percent 1-100, or minor units for fixed
  minSubtotal: number | null; // minor units in the shopper's currency
};

/** How much a code takes off a subtotal (minor units). `short` is how much more the cart needs to reach the minimum. */
export function applyDiscount(rule: DiscountRule | null | undefined, subtotal: number) {
  if (!rule || subtotal <= 0) return { discount: 0, freeShipping: false, short: 0 };
  if (rule.minSubtotal != null && subtotal < rule.minSubtotal) return { discount: 0, freeShipping: false, short: rule.minSubtotal - subtotal };
  if (rule.kind === "free_shipping") return { discount: 0, freeShipping: true, short: 0 };
  const raw = rule.kind === "percent" ? Math.round((subtotal * Math.min(100, Math.max(0, rule.value))) / 100) : rule.value;
  return { discount: Math.min(subtotal, Math.max(0, raw)), freeShipping: false, short: 0 };
}

export const describeDiscount = (r: Pick<DiscountRule, "kind" | "value">, fmt: (minor: number) => string) =>
  r.kind === "percent" ? `${r.value}% off` : r.kind === "fixed" ? `${fmt(r.value)} off` : "Free delivery";

/** A code shown to shoppers in the offer strip, the cart and checkout. */
export type SiteOffer = { code: string; text: string };
