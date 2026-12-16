import type { Metadata } from "next";
import { clientCatalog } from "@/lib/catalog-for-client";
import { CartView } from "./cart-view";
import { siteOffer } from "@/lib/discounts";

/** Shows what belongs to the shopper looking, so it is never cached. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Your cart" };

export default async function CartPage() {
  const catalog = await clientCatalog();
  return <CartView catalog={catalog} offer={await siteOffer(catalog.country.code, catalog.country.currency)} />;
}
