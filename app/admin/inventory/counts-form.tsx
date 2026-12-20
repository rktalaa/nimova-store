"use client";
import { useActionState } from "react";
import { saveCountsAction } from "../stock-actions";

type Cell = { onHand: number; held: number; free: number };
type Row = { id: number; title: string; sku: string; status: string; cells: Record<string, Cell>; waiting?: number };

export function CountsForm({ rows, warehouses, names, low }: { rows: Row[]; warehouses: string[]; names: Record<string, string>; low: number }) {
  const [res, act, pending] = useActionState(saveCountsAction, null);
  const n = res?.startsWith("saved:") ? Number(res.slice(6)) : null;
  return (
    <form action={act} className="panel" style={{ overflowX: "auto" }}>
      <table>
        <thead><tr><th>Product</th>{warehouses.map((w) => <th key={w} className="num">{w}{names[w] ? <><br /><span style={{ fontWeight: 400 }}>{names[w]}</span></> : null}<br /><span className="date">on hand · held · free</span></th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td><strong>{r.title}</strong>{r.status !== "active" && <span className="st" style={{ marginLeft: 6 }}>{r.status}</span>}<br /><span className="date">{r.sku}{r.waiting ? ` · ${r.waiting} waiting for restock` : ""}</span></td>
              {warehouses.map((w) => {
                const c = r.cells[w] ?? { onHand: 0, held: 0, free: 0 };
                return (
                  <td key={w} className={`num ${c.free < 0 ? "neg" : c.free <= low ? "low" : ""}`}>
                    <input className="qty" name={`q:${r.id}:${w}`} defaultValue={c.onHand} inputMode="numeric" aria-label={`${r.title} on hand at ${w}`} />
                    <div className="date">{c.held} · {c.free}</div>
                  </td>
                );
              })}
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={warehouses.length + 1}>No products match.</td></tr>}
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
