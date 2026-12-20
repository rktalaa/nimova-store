import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { PAY_FILTERS, STATUS_LABEL, listOrders, statusCounts, type OrderFilter } from "@/lib/admin-orders";
import { allCountries } from "@/lib/admin-content";
import { paymentLabel } from "@/lib/orders";
import { phoneProblem } from "@/lib/address-rules";
import { money } from "@/lib/money";
import type { OrderStatus } from "@/db/schema";
import { OrderList } from "./order-list";

export const metadata = { title: "Orders" };
export const dynamic = "force-dynamic";

const TABS: (OrderStatus | "")[] = ["", "placed", "confirmed", "packed", "shipped", "delivered", "cancelled", "returned", "pending_payment"];
type SP = OrderFilter & { denied?: string };
/** The filters as a query string, with some of them changed. */
const qs = (f: OrderFilter, change: Partial<OrderFilter> = {}) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...f, ...change })) if (v) p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
};

export default async function Orders({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const sp = await searchParams;
  const f: OrderFilter = { status: sp.status, q: sp.q, from: sp.from, to: sp.to, country: sp.country, pay: sp.pay };
  const [orders, counts, countries] = await Promise.all([listOrders(f), statusCounts(), allCountries()]);
  const total = Object.values(counts).reduce((a, n) => a + (n ?? 0), 0);
  const filtered = !!(f.q || f.from || f.to || f.country || f.pay);
  return (
    <div className="wrap">
      <div className="row" style={{ alignItems: "center", marginTop: 8 }}>
        <h1>Orders</h1>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link className="btn alt sm" href="/admin/orders/cod">Cash on delivery</Link>
          <a className="btn alt sm" href={`/admin/orders/export${qs(f)}`}>Download CSV</a>
        </div>
      </div>
      <div className="stats">
        {([["placed", "New, to confirm"], ["confirmed", "Confirmed, to pack"], ["packed", "Packed, to ship"], ["shipped", "Out with courier"]] as const).map(([s, label]) => (
          <Link key={s} href={`/admin/orders${qs({}, { status: s })}`}><b>{counts[s] ?? 0}</b><span>{label}</span></Link>
        ))}
      </div>
      <div className="chips">
        {TABS.map((s) => (
          <Link key={s || "all"} href={`/admin/orders${qs(f, { status: s })}`} className={(sp.status ?? "") === s ? "on" : ""}>
            {s ? STATUS_LABEL[s] : "All"} <i>{s ? counts[s] ?? 0 : total}</i>
          </Link>
        ))}
      </div>
      <form className="adm-filters">
        {sp.status && <input type="hidden" name="status" value={sp.status} />}
        <label className="sm w2">Search<input name="q" defaultValue={sp.q} placeholder="Order number, email, phone or name" /></label>
        <label className="sm">From<input type="date" name="from" defaultValue={sp.from} /></label>
        <label className="sm">To<input type="date" name="to" defaultValue={sp.to} /></label>
        <label className="sm">Country
          <select name="country" defaultValue={sp.country ?? ""}><option value="">All</option>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select>
        </label>
        <label className="sm">Payment
          <select name="pay" defaultValue={sp.pay ?? ""}><option value="">All</option>{Object.entries(PAY_FILTERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </label>
        <span className="adm-filter-btns">
          <button className="btn sm">Show</button>
          {filtered && <Link href={`/admin/orders${qs({ status: sp.status })}`}>Clear</Link>}
        </span>
      </form>
      {orders.length >= 200 && <p className="date">Showing the newest 200. Narrow the dates to see older ones; the CSV has up to 5,000.</p>}
      <OrderList rows={orders.map((o) => ({
        id: o.id, number: o.number,
        date: o.createdAt.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dubai" }),
        name: `${o.shippingAddress.firstName} ${o.shippingAddress.lastName}`, email: o.email, phone: o.shippingAddress.phone ?? "",
        shipTo: `${o.shippingAddress.city}, ${o.country}`, payment: paymentLabel(o),
        paymentNote: o.paymentMethod === "cod" ? (o.paymentStatus === "paid" ? "Cash collected" : o.paymentStatus === "cod_due" ? "To collect" : "Not due") : "",
        status: o.status, stage: STATUS_LABEL[o.status], total: money(o.total, o.currency),
        flag: ["placed", "confirmed"].includes(o.status) ? phoneProblem(o.country, o.shippingAddress.phone) ?? "" : "",
      }))} />
    </div>
  );
}
