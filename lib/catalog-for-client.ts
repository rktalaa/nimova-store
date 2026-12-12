import { currentCountry, listProducts } from "./store";

/** What the cart and checkout screens need, in plain JSON. */
export async function clientCatalog() {
  const country = await currentCountry();
  const products = await listProducts(country);
  return {
    country: {
      code: country.code, name: country.name, currency: country.currency, enabled: country.enabled,
      tatMinDays: country.tatMinDays, tatMaxDays: country.tatMaxDays, shippingFee: country.shippingFee,
      freeShippingOver: country.freeShippingOver, codEnabled: country.codEnabled, codFee: country.codFee,
    },
    products: products.filter((p) => p.price != null).map((p) => ({ handle: p.handle, title: p.title, price: p.price!, image: p.images[0]?.url ?? null })),
  };
}
export type ClientCatalog = Awaited<ReturnType<typeof clientCatalog>>;
