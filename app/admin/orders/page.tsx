import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { STATUS_LABEL, listOrders, statusCounts } from "@/lib/admin-orders";
import { paymentLabel } from "@/lib/orders";
import { money } from "@/lib/money";
import type { OrderStatus } from "@/db/schema";

export const metadata = { title: "Orders" };
export const dynamic = "force-dynamic";

const TABS: (OrderStatus | "")[] = ["", "placed", "confirmed", "packed", "shipped", "delivered", "cancelled", "returned", "pending_payment"];

export default async function Orders({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; denied?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const [orders, counts] = await Promise.all([listOrders(sp), statusCounts()]);
  const total = Object.values(counts).reduce((a, n) => a + (n ?? 0), 0);
  const href = (s: string) => `/admin/orders${s ? `?status=${s}` : ""}`;
  return (
    <div className="wrap">
      <h1>Orders</h1>
      <div className="stats">
        {([["placed", "New, to confirm"], ["confirmed", "Confirmed, to pack"], ["packed", "Packed, to ship"], ["shipped", "Out with courier"]] as const).map(([s, label]) => (
          <Link key={s} href={href(s)}><b>{counts[s] ?? 0}</b><span>{label}</span></Link>
        ))}
      </div>
      <div className="chips">
        {TABS.map((s) => (
          <Link key={s || "all"} href={href(s)} className={(sp.status ?? "") === s ? "on" : ""}>
            {s ? STATUS_LABEL[s] : "All"} <i>{s ? counts[s] ?? 0 : total}</i>
          </Link>
        ))}
      </div>
      <form className="adm-search">
        {sp.status && <input type="hidden" name="status" value={sp.status} />}
        <input name="q" defaultValue={sp.q} placeholder="Search order number or email" />
        <button className="btn sm">Search</button>
      </form>
      <div className="panel" style={{ overflowX: "auto" }}>
        <table>
          <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Ship to</th><th>Payment</th><th>Stage</th><th className="num">Total</th></tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td><Link href={`/admin/orders/${o.number}`}><b>{o.number}</b></Link></td>
                <td>{o.createdAt.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dubai" })}</td>
                <td>{o.shippingAddress.firstName} {o.shippingAddress.lastName}<br /><span className="date">{o.email}</span></td>
                <td>{o.shippingAddress.city}, {o.country}</td>
                <td>{paymentLabel(o)}{o.paymentMethod === "cod" && <><br /><span className="date">{o.paymentStatus === "paid" ? "Cash collected" : o.paymentStatus === "cod_due" ? "To collect" : "Not due"}</span></>}</td>
                <td><span className={`st ${o.status}`}>{STATUS_LABEL[o.status]}</span></td>
                <td className="num">{money(o.total, o.currency)}</td>
              </tr>
            ))}
            {!orders.length && <tr><td colSpan={7} className="date">No orders here.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
