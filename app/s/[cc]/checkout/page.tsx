import type { Metadata } from "next";
import { clientCatalog } from "@/lib/catalog-for-client";
import { CheckoutForm } from "./checkout-form";
import { checkoutKey } from "@/lib/stripe";
import { siteOffer } from "@/lib/discounts";
import { cardsOn, countryFor } from "@/lib/store";

/** Shows what belongs to the shopper looking, so it is never cached. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const catalog = await clientCatalog();
  const offer = await siteOffer(catalog.country.code, catalog.country.currency);
  // No card form where card payments are switched off for the country (Serviceability).
  const cards = cardsOn(await countryFor(catalog.country.code));
  return <CheckoutForm catalog={catalog} publishableKey={cards ? checkoutKey() : ""} offer={offer} />;
}
