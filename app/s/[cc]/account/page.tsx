import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { currentCustomerId } from "@/lib/auth";
import { ordersForEmail, paymentLabel } from "@/lib/orders";
import { money } from "@/lib/money";
import { OrderStages } from "@/components/order-stages";

/** Shows what belongs to the shopper looking, so it is never cached. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "My account", robots: { index: false } };

export default async function Account() {
  const id = await currentCustomerId();
  if (!id) redirect("/account/login");
  const [me] = await db().select().from(t.customers).where(eq(t.customers.id, id));
  if (!me) redirect("/account/login");
  const orders = await ordersForEmail(me.email);
  const last = orders[0]?.shippingAddress;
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
      <h2 style={{ fontSize: 26, marginTop: 32 }}>Address</h2>
      {last ? <div className="box">{last.firstName} {last.lastName}<br />{last.line1}{last.line2 ? <>, {last.line2}</> : null}<br />{last.city}, {last.country}</div>
        : <p className="date">Saved from your first order.</p>}
    </section></div>
  );
}
