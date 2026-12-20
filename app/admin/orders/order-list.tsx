"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { bulkOrderAction } from "../actions";

export type ListRow = {
  id: number; number: string; date: string; name: string; email: string; phone: string; shipTo: string;
  payment: string; paymentNote: string; status: string; stage: string; total: string; flag: string;
};

/** The order table with tick boxes, and the buttons that act on the ticked orders. */
export function OrderList({ rows }: { rows: ListRow[] }) {
  const [res, act, pending] = useActionState(bulkOrderAction, null);
  const [picked, setPicked] = useState<string[]>([]);
  const all = rows.length > 0 && picked.length === rows.length;
  const toggle = (n: string) => setPicked((p) => (p.includes(n) ? p.filter((x) => x !== n) : [...p, n]));
  const slips = `/admin/orders/slips?n=${encodeURIComponent(picked.join(","))}`;
  return (
    <form action={act} className="panel adm-orders">
      <div className="adm-bulk">
        <span className="date">{picked.length ? `${picked.length} ticked` : "Tick orders to act on several at once"}</span>
        <button className="btn alt sm" name="bulk" value="confirm" disabled={pending || !picked.length}>Confirm</button>
        <button className="btn alt sm" name="bulk" value="pack" disabled={pending || !picked.length}>Mark packed</button>
        <a className={`btn alt sm${picked.length ? "" : " off-btn"}`} href={picked.length ? slips : undefined} target="_blank" rel="noreferrer" aria-disabled={!picked.length}>Print slips</a>
        {res && <span className={res.failed.length ? "err" : "ok"} role="status">{res.msg}</span>}
      </div>
      {res?.failed.length ? <ul className="err" style={{ margin: "0 0 8px" }}>{res.failed.map((f) => <li key={f}>{f}</li>)}</ul> : null}
      <div style={{ overflowX: "auto" }}>
        <table>
          <thead><tr>
            <th style={{ width: 28 }}><input type="checkbox" aria-label="Tick every order shown" checked={all} onChange={() => setPicked(all ? [] : rows.map((r) => r.number))} /></th>
            <th>Order</th><th>Date</th><th>Customer</th><th>Ship to</th><th>Payment</th><th>Stage</th><th className="num">Total</th>
          </tr></thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id}>
                <td><input type="checkbox" name="n" value={o.number} checked={picked.includes(o.number)} onChange={() => toggle(o.number)} aria-label={`Tick ${o.number}`} /></td>
                <td><Link href={`/admin/orders/${o.number}`}><b>{o.number}</b></Link>{o.flag && <><br /><span className="adm-flag" title={o.flag}>Check address</span></>}</td>
                <td>{o.date}</td>
                <td>{o.name}<br /><span className="date">{o.email}{o.phone ? ` · ${o.phone}` : ""}</span></td>
                <td>{o.shipTo}</td>
                <td>{o.payment}{o.paymentNote && <><br /><span className="date">{o.paymentNote}</span></>}</td>
                <td><span className={`st ${o.status}`}>{o.stage}</span></td>
                <td className="num">{o.total}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={8} className="date">No orders here.</td></tr>}
          </tbody>
        </table>
      </div>
    </form>
  );
}
