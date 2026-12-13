import type { ClientCatalog } from "./catalog-for-client";
import { applyDiscount, type DiscountRule } from "./discount-math";

/** Same maths as the server uses at checkout (lib/orders.ts), for showing totals before paying. */
export function totalsFor(cat: ClientCatalog, lines: { handle: string; quantity: number }[], cod = false, rule?: DiscountRule | null) {
  const priced = lines.flatMap((l) => {
    const p = cat.products.find((x) => x.handle === l.handle);
    return p ? [{ ...p, quantity: l.quantity }] : [];
  });
  const subtotal = priced.reduce((a, l) => a + l.price * l.quantity, 0);
  const d = applyDiscount(rule, subtotal);
  const after = subtotal - d.discount;
  const c = cat.country;
  const shipping = !subtotal || d.freeShipping || (c.freeShippingOver != null && after >= c.freeShippingOver) ? 0 : c.shippingFee;
  const codFee = cod ? c.codFee : 0;
  return { priced, subtotal, discount: d.discount, discountShort: d.short, freeShippingCode: d.freeShipping, shipping, codFee, total: after + shipping + codFee };
}
