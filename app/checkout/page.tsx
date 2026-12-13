import type { Metadata } from "next";
import { clientCatalog } from "@/lib/catalog-for-client";
import { CheckoutForm } from "./checkout-form";
import { publishableKey } from "@/lib/stripe";
import { siteOffer } from "@/lib/discounts";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const catalog = await clientCatalog();
  const offer = await siteOffer(catalog.country.code, catalog.country.currency);
  return <CheckoutForm catalog={catalog} publishableKey={publishableKey()} offer={offer} />;
}
