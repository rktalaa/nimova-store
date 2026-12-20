import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { currentCustomerId } from "@/lib/auth";
import { ordersForEmail, paymentLabel } from "@/lib/orders";
import { money } from "@/lib/money";
import { OrderStages } from "@/components/order-stages";
import { savedAddresses } from "@/lib/addresses";
import { isSubscribed } from "@/lib/marketing";

/** Shows what belongs to the shopper looking, so it is never cached. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "My account", robots: { index: false } };

export default async function Account({ searchParams }: { searchParams: Promise<{ prefs?: string }> }) {
  const { prefs } = await searchParams;
  const id = await currentCustomerId();
  if (!id) redirect("/account/login");
  const [me] = await db().select().from(t.customers).where(eq(t.customers.id, id));
  if (!me) redirect("/account/login");
  const [orders, book, subscribed] = await Promise.all([ordersForEmail(me.email), savedAddresses(me.email), isSubscribed(me.email)]);
  return (
    <div className="wrap"><section className="band">
      <div className="row">
        <h1>My account</h1>
        <form action="/api/auth/logout" method="post"><button className="link">Sign out</button></form>
      </div>
      <p className="date">Signed in as {me.email}</p>
      <h2 style={{ fontSize: 26, marginTop: 24 }}>Orders</h2>
      {orders.length ? orders.map((o) => (
        <div className="box" key={o.id} style={{ marginBottom: 16 }}>
          <div className="row" style={{ margin: 0 }}>
            <Link href={`/orders/${o.id}?t=${o.publicToken}`}><b>{o.number}</b></Link>
            <span className="price">{money(o.total, o.currency)}</span>
          </div>
          <p className="date" style={{ margin: "4px 0" }}>
            {o.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} · {paymentLabel(o)} · {o.items.map((i) => `${i.quantity} × ${i.title}`).join(", ")}
          </p>
          <OrderStages status={o.status} />
          {o.status === "delivered" && <Link className="btn alt sm" href={`/review/${o.id}?t=${o.publicToken}`}>Review this order</Link>}
        </div>
      )) : <p>No orders yet. Orders placed with {me.email} show here.</p>}
      <p className="date">Ordered as a guest with another email? <Link href="/orders/lookup">Find an order</Link> with its number.</p>
      <h2 style={{ fontSize: 26, marginTop: 32 }}>Saved addresses</h2>
      {book.length ? (<>
        <div className="cx-addrs">{book.map((a, i) => (
          <div className="box" key={i}>
            {a.firstName} {a.lastName}<br />{a.line1}{a.line2 ? <>, {a.line2}</> : null}<br />{a.city}{a.region ? `, ${a.region}` : ""}{a.postcode ? ` ${a.postcode}` : ""}, {a.country}<br /><span className="date">{a.phone}</span>
            {i === 0 && <div className="date" style={{ marginTop: 6 }}>Last used</div>}
          </div>))}
        </div>
        <p className="date">Taken from your orders. While you're signed in, checkout fills in the last one and lets you pick another.</p>
      </>) : <p className="date">Saved from your first order.</p>}
      <h2 id="preferences" style={{ fontSize: 26, marginTop: 32 }}>Email preferences</h2>
      {prefs && <p className="cx-ok" role="status">Saved.</p>}
      <form action="/api/account/newsletter" method="post" className="box cx-prefs">
        <p style={{ margin: 0 }}>{subscribed ? <>You get our newsletter at {me.email}: new products, restocks and feeding tips.</> : <>You don&apos;t get our newsletter. Order emails always come.</>}</p>
        <input type="hidden" name="subscribe" value={subscribed ? "0" : "1"} />
        <button className={subscribed ? "btn alt sm" : "btn sm"}>{subscribed ? "Unsubscribe" : "Subscribe to the newsletter"}</button>
      </form>
    </section></div>
  );
}
