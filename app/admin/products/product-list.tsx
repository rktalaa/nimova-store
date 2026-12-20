"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { bulkProductsAction } from "../catalog-actions";

type Row = {
  id: number; title: string; handle: string; sku: string; status: string; image: string; price: string;
  stock: { w: string; onHand: number; free: number }[]; total: { onHand: number; free: number }; low: boolean; lowAt: number; waiting?: number;
};

/** The product table, with tick boxes for changing the status or prices of several products at once. */
export function ProductList({ rows, main, currencies, warehouses }: { rows: Row[]; main: string; currencies: string[]; warehouses: string[] }) {
  const [res, act, pending] = useActionState(bulkProductsAction, null);
  const [picked, setPicked] = useState<number[]>([]);
  const [open, setOpen] = useState(false);
  const all = rows.length > 0 && picked.length === rows.length;
  const many = warehouses.length > 1;
  return (
    <form action={act} className="panel" onSubmit={(e) => { if (!confirm(`Change ${picked.length} product${picked.length === 1 ? "" : "s"}? The store updates straight away.`)) e.preventDefault(); }}>
      <div className="adm-bulk">
        <span className="date">{picked.length ? `${picked.length} ticked` : "Tick products to change several at once"}</span>
        <button type="button" className="btn alt sm" disabled={!picked.length} onClick={() => setOpen((o) => !o)}>{open ? "Hide bulk edit" : "Bulk edit"}</button>
        {res && <span className={res.ok ? "ok" : "err"} role="status">{res.msg}</span>}
      </div>
      {open && picked.length > 0 && (
        <div className="adm-bulk-edit">
          <label className="sm">Status
            <select name="status" defaultValue=""><option value="">Leave as is</option><option value="active">Active: on sale</option><option value="draft">Draft: hidden</option><option value="archived">Archived</option></select>
          </label>
          {currencies.map((c) => (
            <span key={c} className="adm-bulk-cur">
              <label className="sm">{c} price<input name={`price_${c}`} inputMode="decimal" placeholder="Leave as is" /></label>
              <label className="sm">{c} was<input name={`was_${c}`} inputMode="decimal" placeholder="Leave as is" /></label>
              <label className="adm-check"><input type="checkbox" name={`clearwas_${c}`} /> Clear {c} was</label>
            </span>
          ))}
          <button className="btn sm" disabled={pending}>{pending ? "Saving…" : `Apply to ${picked.length}`}</button>
        </div>
      )}
      <div style={{ overflowX: "auto" }}>
        <table>
          <thead><tr>
            <th style={{ width: 28 }}><input type="checkbox" aria-label="Tick every product" checked={all} onChange={() => setPicked(all ? [] : rows.map((r) => r.id))} /></th>
            <th></th><th>Product</th><th>SKU</th><th>Status</th><th className="num">Price ({main})</th>
            {warehouses.map((w) => <th key={w} className="num">{w}<br /><span className="date">on hand · free</span></th>)}
            {many && <th className="num">Total<br /><span className="date">on hand · free</span></th>}
            <th className="num" title="Shoppers waiting for a back in stock email">Waiting</th>
          </tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td><input type="checkbox" name="id" value={p.id} checked={picked.includes(p.id)} onChange={() => setPicked((x) => (x.includes(p.id) ? x.filter((y) => y !== p.id) : [...x, p.id]))} aria-label={`Tick ${p.title}`} /></td>
                <td style={{ width: 56 }}>{p.image && <img src={p.image} alt="" width={48} height={48} style={{ objectFit: "cover", borderRadius: 6 }} />}</td>
                <td><Link href={`/admin/products/${p.id}`}><b>{p.title}</b></Link><br /><span className="date">/products/{p.handle}</span>
                  {p.low && <><br /><span className="adm-flag">{p.total.free < 0 ? "Oversold" : "Low stock"}: alert at {p.lowAt}</span></>}</td>
                <td>{p.sku}</td>
                <td><span className={`st ${p.status === "active" ? "delivered" : p.status === "archived" ? "cancelled" : ""}`}>{p.status}</span></td>
                <td className="num">{p.price}</td>
                {p.stock.map((s) => <td key={s.w} className={`num ${s.free < 0 ? "neg" : ""}`}>{s.onHand} · {s.free}</td>)}
                {many && <td className={`num ${p.total.free < 0 ? "neg" : ""}`}><b>{p.total.onHand} · {p.total.free}</b></td>}
                <td className="num">{p.waiting ?? 0}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={7 + warehouses.length + (many ? 1 : 0)} className="date">No products yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </form>
  );
}
