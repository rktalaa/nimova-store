import Link from "next/link";
import { can, requireAdmin } from "@/lib/admin-auth";
import { stockGrid, stockLedger } from "@/lib/admin-stock";
import { CountsForm, LowStockForm } from "./counts-form";
import { waitlistCounts } from "@/lib/back-in-stock";
import { emailReady } from "@/lib/email";
import { getSetting, settingRow } from "@/lib/settings";
import { backInStockSettingAction } from "../stock-actions";

export const metadata = { title: "Inventory" };
export const dynamic = "force-dynamic";

const when = (d: Date) => d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dubai" });
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "");

export default async function Inventory({ searchParams }: { searchParams: Promise<{ q?: string; p?: string; w?: string; low?: string }> }) {
  const me = await requireAdmin("inventory");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase().slice(0, 80);
  const pid = Number(sp.p) || undefined;
  const wh = /^[A-Z0-9-]{2,20}$/.test(sp.w ?? "") ? sp.w : undefined;
  const [grid, ledger, waiting, bisOn, bisRow] = await Promise.all([stockGrid(), stockLedger({ limit: 100, productId: pid, warehouse: wh }), waitlistCounts(), getSetting("back_in_stock_emails"), settingRow("back_in_stock_emails")]);
  let rows = q ? grid.rows.filter((r) => `${r.title} ${r.sku} ${r.handle}`.toLowerCase().includes(q)) : grid.rows;
  if (sp.low) rows = rows.filter((r) => r.low);
  const lowCount = grid.rows.filter((r) => r.status === "active" && r.low).length;
  return (
    <div className="wrap">
      <h1>Inventory</h1>
      <p className="date">Type what&apos;s on the shelf and save. <b>Held</b> is stock promised to new, confirmed or packed orders; <b>free</b> is on hand less held, what&apos;s left to sell. Free below 0 means more was ordered than is on the shelf. Shipping an order takes its items out of stock on hand.</p>
      {lowCount > 0 && <p className="off" role="status">{lowCount} active product{lowCount === 1 ? " is" : "s are"} low on free stock. {!sp.low && <Link href="/admin/inventory?low=1">Show only those</Link>}</p>}
      <form className="row" style={{ marginBottom: 12, gap: 8 }}>
        <input name="q" defaultValue={q} placeholder="Search by name or SKU" style={{ maxWidth: 320 }} />
        <label className="adm-check"><input type="checkbox" name="low" value="1" defaultChecked={!!sp.low} /> Low stock only</label>
        <button className="btn alt sm">Search</button>
        {(q || sp.low) && <Link href="/admin/inventory">Clear</Link>}
      </form>
      {!grid.warehouses.length ? (
        <div className="panel"><p style={{ margin: 0 }}>No warehouses in use yet. {can(me, "warehouses") ? <Link href="/admin/warehouses">Add one in Warehouses</Link> : "Ask the owner to add one in Warehouses"}.</p></div>
      ) : (
        <CountsForm warehouses={grid.warehouses} names={grid.names} rows={rows.map((r) => ({ id: r.id, title: r.title, sku: r.sku, status: r.status, cells: r.cells, total: r.total, lowAt: r.lowAt, low: r.low, waiting: waiting.get(r.id) ?? 0 }))} />
      )}
      <LowStockForm value={grid.lowDefault} />
      <div className="panel">
        <h3 style={{ marginTop: 0 }}>Back in stock emails</h3>
        <p style={{ marginTop: 0 }}>When a product is sold out, shoppers can leave their email on its page. With this on, they get one email when free stock for their country goes from none to some, after you save counts here. With it off, they keep waiting and nobody is emailed.</p>
        <p className="date">Status: <b>{bisOn ? "On" : "Off"}</b>{bisRow ? ` · changed by ${bisRow.updatedBy ?? "someone"} on ${when(bisRow.updatedAt)}` : " · never switched on"}.{!emailReady() && " Email isn't connected, so nothing would be sent."} The wording is under Emails, as &quot;Back in stock&quot;. Waiting now: {[...waiting.values()].reduce((a, b) => a + b, 0)} {[...waiting.values()].reduce((a, b) => a + b, 0) === 1 ? "shopper" : "shoppers"}, shown per product in the grid above.</p>
        <form action={backInStockSettingAction} className="row" style={{ marginBottom: 0, gap: 12, justifyContent: "flex-start" }}>
          <label className="jr-switch"><input type="checkbox" name="emails" defaultChecked={bisOn} /> Email waiting shoppers when a product is back in stock</label>
          <button className="btn sm">Save</button>
        </form>
      </div>
      <div className="panel" id="ledger">
        <div className="row" style={{ alignItems: "center", marginBottom: 8 }}>
          <h3 style={{ margin: 0 }}>Stock log</h3>
          <form className="row" style={{ gap: 8, margin: 0 }} action="/admin/inventory#ledger">
            <select name="p" defaultValue={pid ?? ""} aria-label="Product"><option value="">Every product</option>{grid.rows.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select>
            {grid.warehouses.length > 1 && <select name="w" defaultValue={wh ?? ""} aria-label="Warehouse"><option value="">Every warehouse</option>{grid.warehouses.map((w) => <option key={w}>{w}</option>)}</select>}
            <button className="btn alt sm">Show</button>
          </form>
        </div>
        <p className="date" style={{ marginTop: 0 }}>Every change to stock on hand (counts, shipments, returns put back) and every hold an order placed or let go, newest first.</p>
        {!ledger.length ? <p className="date" style={{ margin: 0 }}>Nothing yet.</p> : (
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead><tr><th>When</th><th>Product</th><th>Warehouse</th><th className="num">On hand</th><th className="num">Held</th><th className="num">On hand after</th><th>Why</th></tr></thead>
              <tbody>{ledger.map((m) => (
                <tr key={m.key}><td>{when(m.at)}</td><td>{m.title}<br /><span className="date">{m.sku}</span></td><td>{m.w}</td>
                  <td className="num">{signed(m.change)}</td><td className="num">{signed(m.held)}</td><td className="num">{m.after ?? ""}</td><td>{m.reason}</td></tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
