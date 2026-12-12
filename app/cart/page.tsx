import type { Metadata } from "next";
import { clientCatalog } from "@/lib/catalog-for-client";
import { CartView } from "./cart-view";

export const metadata: Metadata = { title: "Your cart" };

export default async function CartPage() {
  return <CartView catalog={await clientCatalog()} />;
}
