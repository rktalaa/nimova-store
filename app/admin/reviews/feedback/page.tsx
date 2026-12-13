import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/admin-auth";
import { average } from "@/lib/reviews";
import { Stars } from "@/components/reviews";
import { feedbackHandledAction } from "../../review-actions";
import { ReviewsNav } from "../reviews-nav";

export const metadata = { title: "Order experience" };
export const dynamic = "force-dynamic";

const when = (d: Date) => d.toLocaleString("en-GB", { timeZone: "Asia/Dubai", day: "numeric", month: "short", year: "numeric" });

export default async function Feedback({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await requireAdmin("reviews");
  const { show } = await searchParams;
  const rows = await db().select({ f: t.orderFeedback, number: t.orders.number, email: t.orders.email, addr: t.orders.shippingAddress, country: t.orders.country })
    .from(t.orderFeedback).innerJoin(t.orders, eq(t.orders.id, t.orderFeedback.orderId)).orderBy(desc(t.orderFeedback.createdAt)).limit(200);
  const low = (x: (typeof rows)[number]) => (x.f.delivery ?? 5) <= 2 || (x.f.shopping ?? 5) <= 2;
  const open = (x: (typeof rows)[number]) => !x.f.handled && (low(x) || !!x.f.note);
  const shown = rows.filter((x) => (show === "open" ? open(x) : true));
  const fmt = (v: number | null) => (v == null ? "–" : v.toFixed(1));
  const pct = (k: "delivery" | "shopping") => {
    const v = rows.map((x) => x.f[k]).filter((x): x is number => x != null);
    return v.length ? `${Math.round((v.filter((x) => x >= 4).length / v.length) * 100)}% rated 4 or 5` : "No ratings yet";
  };
  return (
    <div className="wrap">
      <div className="row"><h1>Reviews</h1></div>
      <ReviewsNav active="feedback" />
      <p className="date">How customers rated their delivery and their shopping, once per order. Only the team sees this; it never shows on the site. Low scores and notes stay open until someone marks them handled.</p>
      <div className="stats">
        <a><b>{fmt(average(rows.map((x) => x.f.delivery)))}</b><span>Delivery · {pct("delivery")}</span></a>
        <a><b>{fmt(average(rows.map((x) => x.f.shopping)))}</b><span>Shopping · {pct("shopping")}</span></a>
        <Link href="/admin/reviews/feedback?show=open"><b>{rows.filter(open).length}</b><span>To look at (low score or a note)</span></Link>
      </div>
      <div className="chips">
        <Link href="/admin/reviews/feedback" className={show !== "open" ? "on" : ""}>All <i>{rows.length}</i></Link>
        <Link href="/admin/reviews/feedback?show=open" className={show === "open" ? "on" : ""}>To look at <i>{rows.filter(open).length}</i></Link>
      </div>
      <div className="panel tbl" style={{ overflowX: "auto" }}>
        <table>
          <thead><tr><th>Order</th><th>Delivery</th><th>Shopping</th><th>Note</th><th></th></tr></thead>
          <tbody>
            {shown.map((x) => (
              <tr key={x.f.orderId} className={open(x) ? "low" : undefined}>
                <td><Link href={`/admin/orders/${x.number}`}><b>{x.number}</b></Link><span className="date">{x.addr.firstName} {x.addr.lastName} · {x.country} · {when(x.f.createdAt)}</span></td>
                <td>{x.f.delivery ? <Stars value={x.f.delivery} size={14} /> : "–"}</td>
                <td>{x.f.shopping ? <Stars value={x.f.shopping} size={14} /> : "–"}</td>
                <td style={{ maxWidth: 420, whiteSpace: "pre-wrap" }}>{x.f.note ?? <span className="date">No note</span>}</td>
                <td className="num">
                  <form action={feedbackHandledAction}>
                    <input type="hidden" name="orderId" value={x.f.orderId} /><input type="hidden" name="handled" value={x.f.handled ? "0" : "1"} />
                    {show && <input type="hidden" name="show" value={show} />}
                    <button className="link">{x.f.handled ? "Reopen" : "Mark handled"}</button>
                  </form>
                  <span className="date">{x.email}</span>
                </td>
              </tr>
            ))}
            {!shown.length && <tr><td colSpan={5} className="date">Nothing here yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
