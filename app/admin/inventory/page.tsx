import Link from "next/link";
import { can, requireAdmin } from "@/lib/admin-auth";
import { recentMoves, stockGrid } from "@/lib/admin-stock";
import { CountsForm } from "./counts-form";
import { waitlistCounts } from "@/lib/back-in-stock";
import { emailReady } from "@/lib/email";
import { getSetting, settingRow } from "@/lib/settings";
import { backInStockSettingAction } from "../stock-actions";

export const metadata = { title: "Inventory" };
export const dynamic = "force-dynamic";

const LOW = 5;
const when = (d: Date) => d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dubai" });

export default async function Inventory({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireAdmin("inventory");
  const q = ((await searchParams).q ?? "").trim().toLowerCase().slice(0, 80);
  const [grid, moves, waiting, bisOn, bisRow] = await Promise.all([stockGrid(), recentMoves(40), waitlistCounts(), getSetting("back_in_stock_emails"), settingRow("back_in_stock_emails")]);
  const rows = q ? grid.rows.filter((r) => `${r.title} ${r.sku} ${r.handle}`.toLowerCase().includes(q)) : grid.rows;
  return (
    <div className="wrap">
      <h1>Inventory</h1>
      <p className="date">Type what&apos;s on the shelf and save. Held is stock already promised to new, confirmed or packed orders; free is what&apos;s left to sell. Shipping an order takes its items out of stock. Free stock of {LOW} or less is marked.</p>
      <form className="row" style={{ marginBottom: 12, gap: 8 }}>
        <input name="q" defaultValue={q} placeholder="Search by name or SKU" style={{ maxWidth: 320 }} />
        <button className="btn alt sm">Search</button>
        {q && <Link href="/admin/inventory">Clear</Link>}
      </form>
      {!grid.warehouses.length ? (
        <div className="panel"><p style={{ margin: 0 }}>No warehouses in use yet. {can(me, "warehouses") ? <Link href="/admin/warehouses">Add one in Warehouses</Link> : "Ask the owner to add one in Warehouses"}.</p></div>
      ) : (
        <CountsForm warehouses={grid.warehouses} names={grid.names} low={LOW} rows={rows.map((r) => ({ id: r.id, title: r.title, sku: r.sku, status: r.status, cells: r.cells, waiting: waiting.get(r.id) ?? 0 }))} />
      )}
      <div className="panel">
        <h3 style={{ marginTop: 0 }}>Back in stock emails</h3>
        <p style={{ marginTop: 0 }}>When a product is sold out, shoppers can leave their email on its page. With this on, they get one email when free stock for their country goes from none to some, after you save counts here. With it off, they keep waiting and nobody is emailed.</p>
        <p className="date">Status: <b>{bisOn ? "On" : "Off"}</b>{bisRow ? ` · changed by ${bisRow.updatedBy ?? "someone"} on ${when(bisRow.updatedAt)}` : " · never switched on"}.{!emailReady() && " Email isn't connected, so nothing would be sent."} The wording is under Emails, as &quot;Back in stock&quot;. Waiting now: {[...waiting.values()].reduce((a, b) => a + b, 0)} {[...waiting.values()].reduce((a, b) => a + b, 0) === 1 ? "shopper" : "shoppers"}, shown per product in the grid above.</p>
        <form action={backInStockSettingAction} className="row" style={{ marginBottom: 0, gap: 12, justifyContent: "flex-start" }}>
          <label className="jr-switch"><input type="checkbox" name="emails" defaultChecked={bisOn} /> Email waiting shoppers when a product is back in stock</label>
          <button className="btn sm">Save</button>
        </form>
      </div>
      <div className="panel">
        <h3 style={{ marginTop: 0 }}>Recent stock changes</h3>
        {!moves.length ? <p className="date" style={{ margin: 0 }}>None yet.</p> : (
          <table>
            <thead><tr><th>When</th><th>Product</th><th>Warehouse</th><th className="num">Change</th><th className="num">Now</th><th>Why</th></tr></thead>
            <tbody>{moves.map((m) => (
              <tr key={m.id}><td>{when(m.at)}</td><td>{m.title}<br /><span className="date">{m.sku}</span></td><td>{m.w}</td>
                <td className="num">{m.change > 0 ? `+${m.change}` : m.change}</td><td className="num">{m.after}</td><td>{m.reason}</td></tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </div>
  );
}
