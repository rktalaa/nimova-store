import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/admin-auth";
import { ReviewForm } from "@/components/review-form";

export const metadata = { title: "Customer review form" };
export const dynamic = "force-dynamic";

/** The page a customer sees after delivery, with a made-up order, so the team can see it. Nothing can be sent from here. */
export default async function Preview() {
  await requireAdmin("reviews");
  const products = await db().select({ id: t.products.id, title: t.products.title }).from(t.products).where(eq(t.products.status, "active")).orderBy(asc(t.products.sortOrder)).limit(2);
  const images = await db().select().from(t.productImages).orderBy(asc(t.productImages.position));
  return (
    <div className="wrap">
      <p className="jr-back"><Link href="/admin/reviews">← Reviews</Link></p>
      <p className="off">This is what a customer sees from the link on their delivered order, with a made-up order. The Send button does nothing here.</p>
      <div className="rv-preview">
        <ReviewForm preview orderId={0} token="" number="NIM1234" firstName="Sara" defaultName="Sara A." feedbackDone={false}
          products={products.map((p) => ({ productId: p.id, title: p.title, image: images.find((i) => i.productId === p.id)?.url ?? null, done: null }))} />
      </div>
    </div>
  );
}
