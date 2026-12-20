"use client";
import { useActionState } from "react";
import { saveCountsAction, saveLowStockAction } from "../stock-actions";

type Cell = { onHand: number; held: number; free: number };
type Row = { id: number; title: string; sku: string; status: string; cells: Record<string, Cell>; total: Cell; lowAt: number; low: boolean; waiting?: number };

export function CountsForm({ rows, warehouses, names }: { rows: Row[]; warehouses: string[]; names: Record<string, string> }) {
  const [res, act, pending] = useActionState(saveCountsAction, null);
  const n = res?.startsWith("saved:") ? Number(res.slice(6)) : null;
  const many = warehouses.length > 1;
  return (
    <form action={act} className="panel" style={{ overflowX: "auto" }}>
      <table className="adm-stock">
        <thead><tr><th>Product</th>{warehouses.map((w) => <th key={w} className="num">{w}{names[w] ? <><br /><span style={{ fontWeight: 400 }}>{names[w]}</span></> : null}</th>)}{many && <th className="num">All warehouses</th>}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td><strong>{r.title}</strong>{r.status !== "active" && <span className="st" style={{ marginLeft: 6 }}>{r.status}</span>}<br /><span className="date">{r.sku}{r.waiting ? ` · ${r.waiting} waiting for restock` : ""}</span>
                {r.low && <><br /><span className="adm-flag">{r.total.free < 0 ? "Oversold" : "Low"}: free {r.total.free}, alert at {r.lowAt}</span></>}</td>
              {warehouses.map((w) => {
                const c = r.cells[w] ?? { onHand: 0, held: 0, free: 0 };
                return (
                  <td key={w} className={`num ${c.free < 0 ? "neg" : r.low ? "low" : ""}`}>
                    <label className="adm-qty">On hand <input key={`${r.id}:${w}:${c.onHand}`} className="qty" name={`q:${r.id}:${w}`} defaultValue={c.onHand} inputMode="numeric" aria-label={`${r.title} on hand at ${w}`} /></label>
                    <div className="adm-hf"><span>Held <b>{c.held}</b></span><span>Free <b>{c.free}</b></span></div>
                  </td>
                );
              })}
              {many && <td className="num"><div className="adm-hf"><span>On hand <b>{r.total.onHand}</b></span><span>Held <b>{r.total.held}</b></span><span>Free <b>{r.total.free}</b></span></div></td>}
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={warehouses.length + (many ? 2 : 1)}>No products match.</td></tr>}
        </tbody>
      </table>
      <div className="row" style={{ marginTop: 12, marginBottom: 0, alignItems: "center", gap: 10 }}>
        <input name="reason" placeholder="Why (optional), e.g. Delivery from supplier" maxLength={120} style={{ maxWidth: 360 }} />
        <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {n != null ? <span style={{ color: "var(--green)" }}>{n ? `Saved ${n} change${n > 1 ? "s" : ""}` : "Nothing changed"}</span> : res ? <span className="err">{res}</span> : null}
          <button className="btn sm" disabled={pending}>{pending ? "Saving…" : "Save counts"}</button>
        </span>
      </div>
    </form>
  );
}

/** The store-wide low stock line. A product can set its own in the product form. */
export function LowStockForm({ value }: { value: number }) {
  const [res, act, pending] = useActionState(saveLowStockAction, null);
  return (
    <form action={act} className="panel row" style={{ alignItems: "center", gap: 10 }}>
      <label className="sm" style={{ display: "flex", gap: 8, alignItems: "center" }}>Mark stock low when free stock is at or below
        <input name="lowStock" className="qty" defaultValue={value} inputMode="numeric" aria-label="Low stock line" /></label>
      <span className="date">Applies to every product without its own line (set it in the product form). Low lines are also added to the new order email to the team.</span>
      <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
        {res === "saved" ? <span style={{ color: "var(--green)" }}>Saved</span> : res ? <span className="err">{res}</span> : null}
        <button className="btn alt sm" disabled={pending}>Save</button>
      </span>
    </form>
  );
}
