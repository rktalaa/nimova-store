import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { codCarriers, codOrders } from "@/lib/admin-orders";
import { money } from "@/lib/money";
import { CodList } from "./cod-list";

export const metadata = { title: "Cash on delivery" };
export const dynamic = "force-dynamic";

const day = (d: Date) => d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dubai" });

/** Cash on delivery reconciliation: what couriers delivered, what they've paid over, and what's still to collect. */
export default async function Cod({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; carrier?: string; state?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const [rows, carriers] = await Promise.all([codOrders(sp), codCarriers()]);
  // Totals per currency: delivered, collected, still due.
  const sums = new Map<string, { delivered: number; collected: number; due: number; n: number; nDue: number }>();
  for (const r of rows) {
    const s = sums.get(r.currency) ?? { delivered: 0, collected: 0, due: 0, n: 0, nDue: 0 };
    s.delivered += r.total; s.n++;
    if (r.codCollectedAt) s.collected += r.total;
    if (r.paymentStatus === "cod_due" && r.status === "delivered") { s.due += r.total; s.nDue++; }
    sums.set(r.currency, s);
  }
  // Per courier, what's still to collect.
  const byCarrier = new Map<string, Map<string, number>>();
  for (const r of rows) if (r.paymentStatus === "cod_due" && r.status === "delivered") {
    const k = r.carrier || "No courier";
    const m = byCarrier.get(k) ?? new Map<string, number>();
    m.set(r.currency, (m.get(r.currency) ?? 0) + r.total);
    byCarrier.set(k, m);
  }
  return (
    <div className="wrap">
      <p style={{ marginTop: 20 }}><Link href="/admin/orders">← Orders</Link></p>
      <h1 style={{ margin: "8px 0" }}>Cash on delivery</h1>
      <p className="date">Cash orders the courier has delivered. When a courier pays over a batch, tick those orders and mark the cash collected (the same as the button on each order). Dates are delivery days, Dubai time.</p>
      <form className="adm-filters">
        <label className="sm">Delivered from<input type="date" name="from" defaultValue={sp.from} /></label>
        <label className="sm">To<input type="date" name="to" defaultValue={sp.to} /></label>
        <label className="sm">Courier
          <select name="carrier" defaultValue={sp.carrier ?? ""}><option value="">All</option>{carriers.map((c) => <option key={c} value={c}>{c}</option>)}</select>
        </label>
        <label className="sm">Cash
          <select name="state" defaultValue={sp.state ?? ""}><option value="">All</option><option value="due">Not collected</option><option value="collected">Collected</option></select>
        </label>
        <span className="adm-filter-btns"><button className="btn sm">Show</button>{(sp.from || sp.to || sp.carrier || sp.state) && <Link href="/admin/orders/cod">Clear</Link>}</span>
      </form>
      <div className="stats">
        {[...sums].map(([cur, s]) => (
          <div key={cur} className="adm-stat"><b>{money(s.due, cur)}</b><span>To collect · {s.nDue} order{s.nDue === 1 ? "" : "s"}</span><span className="date">Delivered {money(s.delivered, cur)} · collected {money(s.collected, cur)}</span></div>
        ))}
        {!sums.size && <div className="adm-stat"><b>0</b><span>Nothing to collect</span></div>}
      </div>
      {byCarrier.size > 0 && (
        <p className="date">Still to collect by courier: {[...byCarrier].map(([c, m]) => `${c} ${[...m].map(([cur, v]) => money(v, cur)).join(" + ")}`).join(" · ")}</p>
      )}
      <CodList rows={rows.map((r) => ({
        number: r.number, name: r.name, delivered: r.deliveredAt ? day(r.deliveredAt) : "—", carrier: r.carrier ?? "", awb: r.trackingNumber ?? "",
        total: money(r.total, r.currency), collected: r.codCollectedAt ? day(r.codCollectedAt) : "", due: r.paymentStatus === "cod_due" && r.status === "delivered", returned: r.status === "returned",
      }))} />
    </div>
  );
}
