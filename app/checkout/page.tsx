import type { Metadata } from "next";
import { clientCatalog } from "@/lib/catalog-for-client";
import { CheckoutForm } from "./checkout-form";
import { publishableKey } from "@/lib/stripe";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  return <CheckoutForm catalog={await clientCatalog()} publishableKey={publishableKey()} />;
}
