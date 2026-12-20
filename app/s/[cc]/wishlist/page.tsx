import type { Metadata } from "next";
import { WishlistView } from "./wishlist-view";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false, follow: true }, alternates: { canonical: "/wishlist" } };

export const revalidate = 300;
export function generateStaticParams() { return []; }

/** The saved list lives in the shopper's browser, so the page is the same for everyone and the list loads in it. */
export default function Wishlist() {
  return (
    <section className="band"><div className="wrap">
      <WishlistView />
    </div></section>
  );
}
