import type { ClientCatalog } from "./catalog-for-client";

/** Same maths as the server uses at checkout (lib/orders.ts), for showing totals before paying. */
export function totalsFor(cat: ClientCatalog, lines: { handle: string; quantity: number }[], cod = false) {
  const priced = lines.flatMap((l) => {
    const p = cat.products.find((x) => x.handle === l.handle);
    return p ? [{ ...p, quantity: l.quantity }] : [];
  });
  const subtotal = priced.reduce((a, l) => a + l.price * l.quantity, 0);
  const c = cat.country;
  const shipping = !subtotal || (c.freeShippingOver != null && subtotal >= c.freeShippingOver) ? 0 : c.shippingFee;
  const codFee = cod ? c.codFee : 0;
  return { priced, subtotal, shipping, codFee, total: subtotal + shipping + codFee };
}
