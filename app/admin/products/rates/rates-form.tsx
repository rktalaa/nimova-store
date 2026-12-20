"use client";
import { useActionState } from "react";
import { saveRatesAction } from "../../catalog-actions";

type Row = { c: string; value: string; fromPrices: string; source: string };

export function RatesForm({ rows, round, base }: { rows: Row[]; round: "99" | "00"; base: string }) {
  const [res, act, pending] = useActionState(saveRatesAction, null);
  return (
    <form action={act} className="panel">
      <table>
        <thead><tr><th>Currency</th><th className="num">1 {base} is</th><th>From today&apos;s prices</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.c}>
            <td>{r.c}</td>
            <td className="num"><input className="qty" name={`rate_${r.c}`} defaultValue={r.value} placeholder={r.fromPrices || "Not set"} inputMode="decimal" aria-label={`${r.c} per ${base}`} style={{ width: 110 }} /></td>
            <td className="date">{r.fromPrices ? `${r.fromPrices}${r.source === "prices" ? " (in use while the box is empty)" : ""}` : "No products priced in both yet"}</td>
          </tr>
        ))}</tbody>
      </table>
      <div className="row" style={{ marginTop: 12, marginBottom: 0, alignItems: "center", gap: 10 }}>
        <label className="sm" style={{ display: "flex", gap: 8, alignItems: "center" }}>Round to
          <select name="round" defaultValue={round}><option value="99">.99, like 58.99</option><option value="00">whole, like 59.00</option></select>
        </label>
        <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {res && <span className={res.ok ? "ok" : "err"}>{res.msg}</span>}
          <button className="btn sm" disabled={pending}>{pending ? "Saving…" : "Save rates"}</button>
        </span>
      </div>
      <p className="date" style={{ marginBottom: 0 }}>Empty a box to go back to the rate from today&apos;s prices.</p>
    </form>
  );
}
