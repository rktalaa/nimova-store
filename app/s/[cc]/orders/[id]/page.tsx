import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { timingSafeEqual } from "node:crypto";
import { getOrder, paymentLabel, syncPayment } from "@/lib/orders";
import { arrivalWindow, money } from "@/lib/money";
import { OrderStages } from "@/components/order-stages";
import { ClearCart } from "./clear-cart";
import { and, asc, eq } from "drizzle-orm";
import { db, t } from "@/db";

/** Shows what belongs to the shopper looking, so it is never cached. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export default async function OrderPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ t?: string; redirect_status?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  let order = Number(id) ? await getOrder(Number(id)) : null;
  if (!order || !sp.t || !same(sp.t, order.publicToken)) notFound();
  if (await syncPayment(order)) order = (await getOrder(order.id))!;
  const a = order.shippingAddress;
  // Notes the team wrote for the buyer in the admin (internal notes never show here).
  const notes = await db().select({ id: t.orderNotes.id, body: t.orderNotes.body, at: t.orderNotes.createdAt }).from(t.orderNotes)
    .where(and(eq(t.orderNotes.orderId, order.id), eq(t.orderNotes.kind, "customer"))).orderBy(asc(t.orderNotes.createdAt)).catch(() => []);
  const eta = arrivalWindow(order.tatMinDays ?? 1, order.tatMaxDays ?? 3, order.createdAt);
  const paid = order.paymentStatus === "paid" || order.paymentMethod === "cod";
  const failed = order.paymentStatus === "failed" || sp.redirect_status === "failed";
  return (
    <div className="wrap"><div className="two">
      <div>
        {!failed && <ClearCart />}
        <p className="date">Order {order.number}</p>
        {failed ? (<>
          <h1>The payment didn&apos;t go through</h1>
          <p>Nothing was charged. Your cart is still saved.</p>
          <Link className="btn" href="/checkout">Try again</Link>
        </>) : (<>
          <h1>Thank you, {a.firstName}</h1>
          <p>{paid ? `Your order is confirmed and arrives ${eta}. We've emailed ${order.email}.` : "We're confirming your payment. This page updates when you refresh it."}</p>
          <OrderStages status={order.status} />
          {order.carrier && (order.status === "shipped" || order.status === "delivered") && (
            <p>Sent with {order.carrier}{order.trackingNumber ? `, tracking number ${order.trackingNumber}` : ""}.{" "}
              {order.trackingUrl && <a href={order.trackingUrl} target="_blank" rel="noreferrer">Track your parcel</a>}</p>
          )}
          {notes.length > 0 && (
            <div className="box" style={{ margin: "16px 0" }}>
              <b>A note from Nimova</b>
              {notes.map((n) => <p key={n.id} style={{ whiteSpace: "pre-line", margin: "6px 0 0" }}>{n.body}</p>)}
            </div>
          )}
          {order.status === "delivered" && <p><Link className="btn" href={`/review/${order.id}?t=${order.publicToken}`}>Review your order</Link></p>}
          <Link className="btn alt" href="/account">See it in My account</Link>
        </>)}
      </div>
      <aside className="box sum" style={{ alignSelf: "start" }}>
        <h3>Summary</h3>
        {order.items.map((i) => <div key={i.id}><span>{i.quantity} × {i.title}</span><span>{money(i.unitPrice * i.quantity, order.currency)}</span></div>)}
        {order.discount > 0 && <div><span>Discount{order.discountCode ? ` (${order.discountCode})` : ""}</span><span>−{money(order.discount, order.currency)}</span></div>}
        <div><span>Delivery</span><span>{order.shipping ? money(order.shipping, order.currency) : "Free"}</span></div>
        {order.codFee > 0 && <div><span>Cash on delivery fee</span><span>{money(order.codFee, order.currency)}</span></div>}
        <div className="tot"><span>Total</span><span>{money(order.total, order.currency)}</span></div>
        <p className="date">{paymentLabel(order)} · {a.city}, {a.country}</p>
      </aside>
    </div></div>
  );
}
