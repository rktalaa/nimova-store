import { currentCountry, listProducts } from "./store";
import { stockForCountry } from "./routes";

/** What the cart and checkout screens need, in plain JSON. */
export async function clientCatalog() {
  const country = await currentCountry();
  const products = (await listProducts(country)).filter((p) => p.price != null);
  // Stock never stops the cart from showing: if it can't be read, nothing is marked sold out.
  const stock = await stockForCountry(country, products.map((p) => p.id)).catch((e) => { console.error("stock check skipped", e); return new Map(); });
  return {
    country: {
      code: country.code, name: country.name, currency: country.currency, enabled: country.enabled,
      tatMinDays: country.tatMinDays, tatMaxDays: country.tatMaxDays, shippingFee: country.shippingFee,
      freeShippingOver: country.freeShippingOver, codEnabled: country.codEnabled, codFee: country.codFee,
    },
    products: products.map((p) => {
      const s = stock.get(p.id);
      return {
        handle: p.handle, title: p.title, price: p.price!, compareAt: p.compareAt, image: p.images[0]?.url ?? null,
        soldOut: !!s?.soldOut,
        left: s?.tracked ? s.free : null, // units free to sell, only where the team keeps count
      };
    }),
  };
}
export type ClientCatalog = Awaited<ReturnType<typeof clientCatalog>>;
