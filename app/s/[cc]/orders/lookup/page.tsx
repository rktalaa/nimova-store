import Link from "next/link";
import type { Metadata } from "next";

/** Shows a message from the lookup, so it is never cached. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Find your order", robots: { index: false } };

/** For shoppers who checked out without signing in: email and order number open the order's page. */
export default async function OrderLookup({ searchParams }: { searchParams: Promise<{ nf?: string }> }) {
  const { nf } = await searchParams;
  return (
    <div className="wrap"><section className="band cx-narrow">
      <h1>Find your order</h1>
      <p>Type the email you ordered with and your order number. It starts with NIM and is in your confirmation email.</p>
      {nf && <p className="err" role="alert">We couldn&apos;t find an order with those details. Check the email and order number and try again, or <Link href="/pages/contact">contact us</Link>.</p>}
      <form action="/api/orders/lookup" method="post" className="cx-lookup">
        <label className="sm">Email<input type="email" name="email" required autoComplete="email" maxLength={200} /></label>
        <label className="sm">Order number<input name="number" required placeholder="NIM1004" maxLength={40} autoCapitalize="characters" /></label>
        <button className="btn">Find my order</button>
      </form>
      <p className="date">Have an account? <Link href="/account">Sign in</Link> to see all your orders.</p>
    </section></div>
  );
}
