import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { timingSafeEqual } from "node:crypto";
import { displayName, reviewableItems } from "@/lib/reviews";
import { ReviewForm } from "@/components/review-form";

export const metadata: Metadata = { title: "Review your order", robots: { index: false } };
export const dynamic = "force-dynamic";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export default async function ReviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const data = Number(id) ? await reviewableItems(Number(id)) : null;
  if (!data || !sp.t || !same(sp.t, data.order.publicToken)) notFound();
  const o = data.order;
  if (o.status !== "delivered") {
    return (
      <div className="wrap"><section className="band" style={{ maxWidth: 720 }}>
        <p className="date">Order {o.number}</p>
        <h1>Review your order</h1>
        <p>You can review your order once it has been delivered. We&apos;ll send you a link when it arrives.</p>
        <Link className="btn alt" href={`/orders/${o.id}?t=${sp.t}`}>Track your order</Link>
      </section></div>
    );
  }
  return (
    <div className="wrap"><section className="band" style={{ maxWidth: 820 }}>
      <ReviewForm
        orderId={o.id} token={sp.t} number={o.number} firstName={o.shippingAddress.firstName}
        defaultName={displayName(o.shippingAddress.firstName, o.shippingAddress.lastName)}
        products={data.products.map((p) => ({ productId: p.productId, title: p.title, image: p.image, done: p.review ? (p.review.status === "pending" ? "waiting" : p.review.status === "approved" ? "live" : "closed") : null }))}
        feedbackDone={!!data.feedback}
      />
    </section></div>
  );
}
