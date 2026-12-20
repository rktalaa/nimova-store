import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { clientCatalog } from "@/lib/catalog-for-client";
import { CheckoutForm, type SavedDetails } from "./checkout-form";
import { checkoutKey } from "@/lib/stripe";
import { siteOffer } from "@/lib/discounts";
import { cardsOn, countryFor } from "@/lib/store";
import { currentCustomerId } from "@/lib/auth";
import { savedAddresses } from "@/lib/addresses";
import { returnsLine } from "@/lib/returns-line";

/** Shows what belongs to the shopper looking, so it is never cached. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Checkout" };

/** A signed-in shopper's email and past addresses for this country, to fill the form in. */
async function savedDetails(country: string): Promise<SavedDetails | null> {
  try {
    const id = await currentCustomerId();
    if (!id) return null;
    const [me] = await db().select().from(t.customers).where(eq(t.customers.id, id));
    if (!me) return null;
    return { email: me.email, addresses: await savedAddresses(me.email, country) };
  } catch (e) {
    console.error("saved details skipped", e);
    return null;
  }
}

export default async function CheckoutPage() {
  const catalog = await clientCatalog();
  const [offer, saved, returns, country] = await Promise.all([
    siteOffer(catalog.country.code, catalog.country.currency), savedDetails(catalog.country.code), returnsLine(), countryFor(catalog.country.code),
  ]);
  // No card form where card payments are switched off for the country (Serviceability).
  const cards = cardsOn(country);
  return <CheckoutForm catalog={catalog} publishableKey={cards ? checkoutKey() : ""} offer={offer} saved={saved} returns={returns} />;
}
