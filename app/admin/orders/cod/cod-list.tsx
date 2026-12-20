"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { bulkCashAction } from "../../actions";

export type CodRow = { number: string; name: string; delivered: string; carrier: string; awb: string; total: string; collected: string; due: boolean; returned: boolean };

/** Delivered cash orders, with tick boxes to mark a courier's batch as collected. */
export function CodList({ rows }: { rows: CodRow[] }) {
  const [res, act, pending] = useActionState(bulkCashAction, null);
  const due = rows.filter((r) => r.due);
  const [picked, setPicked] = useState<string[]>([]);
  const all = due.length > 0 && picked.length === due.length;
  return (
    <form action={act} className="panel" onSubmit={(e) => { if (!confirm(`Mark cash collected on ${picked.length} order${picked.length === 1 ? "" : "s"}?`)) e.preventDefault(); }}>
      <div className="adm-bulk">
        <span className="date">{picked.length ? `${picked.length} ticked` : "Tick the orders whose cash the courier has paid over"}</span>
        <button className="btn mint sm" disabled={pending || !picked.length}>{pending ? "Saving…" : "Mark cash collected"}</button>
        {res && <span className={res.failed.length ? "err" : "ok"} role="status">{res.msg}</span>}
      </div>
      <div style={{ overflowX: "auto" }}>
        <table>
          <thead><tr>
            <th style={{ width: 28 }}><input type="checkbox" aria-label="Tick every order still to collect" checked={all} onChange={() => setPicked(all ? [] : due.map((r) => r.number))} /></th>
            <th>Order</th><th>Delivered</th><th>Courier</th><th className="num">Cash</th><th>Collected</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.number}>
                <td>{r.due && <input type="checkbox" name="n" value={r.number} checked={picked.includes(r.number)} onChange={() => setPicked((p) => (p.includes(r.number) ? p.filter((x) => x !== r.number) : [...p, r.number]))} aria-label={`Tick ${r.number}`} />}</td>
                <td><Link href={`/admin/orders/${r.number}`}><b>{r.number}</b></Link><br /><span className="date">{r.name}</span></td>
                <td>{r.delivered}{r.returned && <><br /><span className="date">Returned later</span></>}</td>
                <td>{r.carrier || "—"}{r.awb && <><br /><span className="date">{r.awb}</span></>}</td>
                <td className="num">{r.total}</td>
                <td>{r.collected ? r.collected : r.due ? <span className="adm-flag">Not collected</span> : <span className="date">Nothing due</span>}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={6} className="date">No delivered cash orders match.</td></tr>}
          </tbody>
        </table>
      </div>
    </form>
  );
}
