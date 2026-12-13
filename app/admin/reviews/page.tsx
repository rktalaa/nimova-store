import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/admin-auth";
import { REJECT_REASONS, average } from "@/lib/reviews";
import { Stars } from "@/components/reviews";
import { approveReviewAction, deleteReviewAction, rejectReviewAction, removePhotoAction, replyReviewAction } from "../review-actions";
import { ReviewsNav } from "./reviews-nav";

export const metadata = { title: "Reviews" };
export const dynamic = "force-dynamic";

const when = (d: Date) => d.toLocaleString("en-GB", { timeZone: "Asia/Dubai", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const LABEL: Record<string, string> = { pending: "Waiting", approved: "Live", rejected: "Rejected" };
const CLS: Record<string, string> = { pending: "placed", approved: "delivered", rejected: "cancelled" };
const COUNTRY: Record<string, string> = { AE: "UAE", SA: "Saudi Arabia" };

type SP = { show?: string; product?: string; stars?: string; done?: string };

export default async function Reviews({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin("reviews");
  const sp = await searchParams;
  const show = ["pending", "approved", "rejected", "all"].includes(sp.show ?? "") ? sp.show! : "pending";
  const productId = Number(sp.product) || 0;
  const starsF = Number(sp.stars) || 0;
  const d = db();
  const [counts, products, feedback, all] = await Promise.all([
    d.select({ status: t.reviews.status, n: sql<number>`count(*)::int` }).from(t.reviews).groupBy(t.reviews.status),
    d.select({ id: t.products.id, title: t.products.title, handle: t.products.handle }).from(t.products).orderBy(t.products.sortOrder),
    d.select({ delivery: t.orderFeedback.delivery, shopping: t.orderFeedback.shopping }).from(t.orderFeedback),
    d.select({ rating: t.reviews.rating, quality: t.reviews.quality }).from(t.reviews).where(eq(t.reviews.status, "approved")),
  ]);
  const n = (s: string) => counts.find((c) => c.status === s)?.n ?? 0;
  const where = [
    ...(show === "all" ? [] : [eq(t.reviews.status, show)]),
    ...(productId ? [eq(t.reviews.productId, productId)] : []),
    ...(starsF ? [eq(t.reviews.rating, starsF)] : []),
  ];
  const list = await d.select({ r: t.reviews, product: t.products.title, handle: t.products.handle, order: t.orders.number })
    .from(t.reviews)
    .innerJoin(t.products, eq(t.products.id, t.reviews.productId))
    .leftJoin(t.orders, eq(t.orders.id, t.reviews.orderId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(show === "pending" ? t.reviews.createdAt : desc(t.reviews.createdAt))
    .limit(100);

  const q = (x: Partial<SP>) => {
    const m = { show, product: productId ? String(productId) : undefined, stars: starsF ? String(starsF) : undefined, ...x };
    const p = new URLSearchParams(Object.entries(m).filter(([k, v]) => v && k !== "done" && !(k === "show" && v === "pending")) as [string, string][]);
    return `/admin/reviews${p.size ? `?${p}` : ""}`;
  };
  const here = q({});
  const chip = (key: string, label: string, count?: number) => (
    <Link href={q({ show: key })} className={show === key ? "on" : ""}>{label}{count != null && <i>{count}</i>}</Link>
  );
  const avg = average(all.map((x) => x.rating));
  const fmt = (v: number | null) => (v == null ? "–" : v.toFixed(1));
  const del = average(feedback.map((x) => x.delivery)), shop = average(feedback.map((x) => x.shopping));

  return (
    <div className="wrap">
      <div className="row"><h1>Reviews</h1><Link className="btn alt" href="/admin/reviews/preview">See the customer form</Link></div>
      <ReviewsNav active="reviews" waiting={n("pending")} />
      {sp.done && <p className="off ok" role="status">{sp.done}</p>}
      <div className="stats">
        <Link href={q({ show: "pending" })}><b>{n("pending")}</b><span>Waiting for approval</span></Link>
        <Link href={q({ show: "approved" })}><b>{fmt(avg)}</b><span>Average product rating, {all.length} live</span></Link>
        <Link href={q({ show: "approved" })}><b>{fmt(average(all.map((x) => x.quality)))}</b><span>Average product quality</span></Link>
        <Link href="/admin/reviews/feedback"><b>{fmt(del)}</b><span>Delivery, {feedback.filter((x) => x.delivery).length} ratings</span></Link>
        <Link href="/admin/reviews/feedback"><b>{fmt(shop)}</b><span>Shopping, {feedback.filter((x) => x.shopping).length} ratings</span></Link>
      </div>
      <div className="rv-filter">
        <div className="chips" style={{ margin: 0 }}>
          {chip("pending", "Waiting", n("pending"))}{chip("approved", "Live", n("approved"))}{chip("rejected", "Rejected", n("rejected"))}{chip("all", "All")}
        </div>
        <form action="/admin/reviews" className="rv-selects">
          {show !== "pending" && <input type="hidden" name="show" value={show} />}
          <select name="product" defaultValue={productId || ""} aria-label="Product">
            <option value="">All products</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
          <select name="stars" defaultValue={starsF || ""} aria-label="Stars">
            <option value="">Any rating</option>
            {[5, 4, 3, 2, 1].map((s) => <option key={s} value={s}>{s} stars</option>)}
          </select>
          <button className="btn alt sm">Filter</button>
        </form>
      </div>
      {show === "pending" && n("pending") > 0 && <p className="date">Reviews with words or photos wait here until someone approves them. Oldest first. Star ratings with no words go live on their own.</p>}

      {list.map(({ r, product, handle, order }) => (
        <div className="panel rv-adm" key={r.id} id={`r${r.id}`}>
          <div className="rv-adm-head">
            <div>
              <span className={`st ${CLS[r.status]}`}>{LABEL[r.status] ?? r.status}</span>
              <a href={`https://www.nimovababy.com/products/${handle}#reviews`} target="_blank" rel="noopener"><b>{product}</b></a>
            </div>
            <span className="date">{when(r.createdAt)}</span>
          </div>
          <div className="rv-adm-grid">
            <div>
              <div className="rv-head"><Stars value={r.rating} size={18} />{r.title && <b>{r.title}</b>}</div>
              <p className="rv-sub">
                {r.quality ? <span>Quality {r.quality}/5</span> : null}
                {r.value ? <span>Value {r.value}/5</span> : null}
                {r.recommend != null && <span>{r.recommend ? "Would recommend" : "Would not recommend"}</span>}
              </p>
              {r.body ? <p className="rv-body">{r.body}</p> : <p className="date">Star rating only, no words.</p>}
              {r.photos.length > 0 && (
                <div className="rv-pics">
                  {r.photos.map((u) => (
                    <form key={u} action={removePhotoAction} className="rv-pic">
                      <a href={u} target="_blank" rel="noopener"><img src={u} alt="Customer photo" /></a>
                      <input type="hidden" name="id" value={r.id} /><input type="hidden" name="url" value={u} /><input type="hidden" name="back" value={here} />
                      <button className="link">Remove photo</button>
                    </form>
                  ))}
                </div>
              )}
              {r.flags.length > 0 && <p className="rv-flags">Check: {r.flags.join(", ")}</p>}
              {r.rejectReason && r.status === "rejected" && <p className="date">Rejected: {r.rejectReason}{r.moderatedBy ? ` (${r.moderatedBy})` : ""}</p>}
              {r.status === "approved" && r.moderatedBy && <p className="date">Approved by {r.moderatedBy}</p>}
            </div>
            <aside className="rv-adm-who">
              <b>{r.name}</b>
              <span>{r.email ?? "No email"}</span>
              <span>{r.country ? COUNTRY[r.country] ?? r.country : ""}{order ? <> · <Link href={`/admin/orders/${order}`}>{order}</Link></> : null}</span>
              <span>{r.verified ? "✓ Verified purchase" : r.source === "judgeme" ? "Imported from Judge.me" : "Not verified"}</span>
              {r.helpful > 0 && <span>{r.helpful} found it helpful</span>}
            </aside>
          </div>
          <div className="rv-adm-acts">
            {r.status !== "approved" && (
              <form action={approveReviewAction}>
                <input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={here} />
                <button className="btn sm">Approve and publish</button>
              </form>
            )}
            {r.status !== "rejected" && (
              <form action={rejectReviewAction} className="rv-reject">
                <input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={here} />
                <select name="reason" aria-label="Reason" defaultValue="">
                  <option value="" disabled>Reason…</option>
                  {REJECT_REASONS.map((x) => <option key={x}>{x}</option>)}
                </select>
                <button className="btn alt sm">{r.status === "approved" ? "Take down" : "Reject"}</button>
              </form>
            )}
            <details className="rv-replybox">
              <summary>{r.reply ? "Edit the store's reply" : "Reply publicly"}</summary>
              <form action={replyReviewAction}>
                <input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={here} />
                <textarea name="reply" rows={3} maxLength={2000} defaultValue={r.reply ?? ""} placeholder="Thank the customer, or explain how you're putting it right. This shows under the review." />
                <button className="btn alt sm">Save reply</button>
              </form>
            </details>
            <form action={deleteReviewAction} className="rv-del">
              <input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={here} />
              <button className="link">Delete</button>
            </form>
          </div>
          {r.reply && <div className="rv-reply"><b>Reply from Nimova</b><p>{r.reply}</p></div>}
        </div>
      ))}
      {!list.length && (
        <div className="panel"><p className="date" style={{ margin: 0 }}>
          {show === "pending" ? "Nothing waiting. New reviews with words or photos show up here before they go live." : "No reviews here yet."}
        </p></div>
      )}
      <p className="date">Customers can review a product once their order is delivered, from the order page, My account, or the review email if it&apos;s switched on. Their words can&apos;t be edited here, only approved, rejected or answered.</p>
    </div>
  );
}
