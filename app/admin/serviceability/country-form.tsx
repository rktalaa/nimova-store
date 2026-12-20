"use client";
import { useActionState, useState } from "react";
import { saveCountryAction } from "../content-actions";

type R = { warehouseCode: string; tatMinDays: string; tatMaxDays: string };
type C = { code: string; name: string; currency: string; enabled: boolean; routes: R[]; shippingFee: string; freeShippingOver: string; codEnabled: boolean; codUntilCards: boolean; codFee: string; sortOrder: string; cardsEnabled: boolean };

export function CountryForm({ c, warehouses, warnings = [], cardsLive }: { c: C | null; warehouses: { code: string; name: string; active: boolean }[]; warnings?: string[]; cardsLive: boolean }) {
  const [res, act, pending] = useActionState(saveCountryAction, null);
  const [routes, setRoutes] = useState<R[]>(c?.routes.length ? c.routes : [{ warehouseCode: "", tatMinDays: "1", tatMaxDays: "3" }]);
  const setR = (i: number, k: keyof R, v: string) => setRoutes((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const moveR = (i: number, d: number) => setRoutes((rs) => { const j = i + d; if (j < 0 || j >= rs.length) return rs; const n = [...rs]; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const box = (name: string, label: string, on: boolean) => (
    <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" name={name} defaultChecked={on} style={{ width: 18, minHeight: 18 }} />{label}</label>
  );
  const f = (name: keyof C, label: string, extra?: object) => <label className="sm">{label}<input name={name} defaultValue={c ? String(c[name]) : ""} {...extra} /></label>;
  return (
    <form action={act} className="panel">
      <div className="row" style={{ marginBottom: 12, alignItems: "center" }}>
        <h3 style={{ margin: 0 }}>{c ? `${c.name} (${c.code})` : "Add a country"}</h3>
        {box("enabled", "Selling here", c?.enabled ?? false)}
      </div>
      {warnings.length > 0 && (
        <div className="adm-warn" role="alert">
          <b>Settings that clash</b>
          <ul>{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))", gap: 10 }}>
        {c ? <input type="hidden" name="code" value={c.code} /> : f("code", "Country code, e.g. KW", { required: true, maxLength: 2 })}
        {f("name", "Name", { required: true })}
        {f("currency", "Currency, e.g. AED", { required: true, maxLength: 3 })}
        {f("shippingFee", "Delivery fee", { inputMode: "decimal" })}
        {f("freeShippingOver", "Free delivery from (empty: never)", { inputMode: "decimal" })}
        {f("codFee", "Cash on delivery fee", { inputMode: "decimal" })}
        {f("sortOrder", "Order in the country list", { inputMode: "numeric" })}
      </div>
      <h4 style={{ margin: "16px 0 6px" }}>Ships from, with delivery days</h4>
      <p className="date" style={{ marginTop: 0 }}>Orders go to the first warehouse that has every item in stock, else to the first one. Days count from the order date.</p>
      <table className="routes">
        <thead><tr><th>Try</th><th>Warehouse</th><th className="num">Earliest day</th><th className="num">Latest day</th><th /></tr></thead>
        <tbody>
          {routes.map((r, i) => (
            <tr key={i}>
              <td>{i + 1}</td>
              <td>
                <select name="r_wh" value={r.warehouseCode} onChange={(e) => setR(i, "warehouseCode", e.target.value)} aria-label={`Warehouse ${i + 1}`}>
                  <option value="">Choose…</option>
                  {warehouses.map((w) => <option key={w.code} value={w.code}>{w.code}{w.name ? ` · ${w.name}` : ""}{w.active ? "" : " (off)"}</option>)}
                  {r.warehouseCode && !warehouses.some((w) => w.code === r.warehouseCode) && <option value={r.warehouseCode}>{r.warehouseCode}</option>}
                </select>
              </td>
              <td className="num"><input className="qty" name="r_min" value={r.tatMinDays} inputMode="numeric" onChange={(e) => setR(i, "tatMinDays", e.target.value)} aria-label={`Earliest day ${i + 1}`} /></td>
              <td className="num"><input className="qty" name="r_max" value={r.tatMaxDays} inputMode="numeric" onChange={(e) => setR(i, "tatMaxDays", e.target.value)} aria-label={`Latest day ${i + 1}`} /></td>
              <td style={{ whiteSpace: "nowrap" }}>
                <button type="button" className="link" onClick={() => moveR(i, -1)} aria-label="Try earlier">↑</button>{" "}
                <button type="button" className="link" onClick={() => moveR(i, 1)} aria-label="Try later">↓</button>{" "}
                <button type="button" className="link" onClick={() => setRoutes((rs) => rs.filter((_, j) => j !== i))}>Remove</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="btn alt sm" style={{ marginTop: 8 }} onClick={() => setRoutes((rs) => [...rs, { warehouseCode: "", tatMinDays: "1", tatMaxDays: "3" }])}>Add a warehouse</button>
      <div className="row" style={{ marginTop: 12, marginBottom: 0, alignItems: "center" }}>
        <span style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
          <input type="hidden" name="cardsField" value="1" />
          {box("cardsEnabled", cardsLive ? "Take card payments" : "Take card payments (once Stripe is set up)", c?.cardsEnabled ?? true)}
          {box("codEnabled", "Offer cash on delivery", c?.codEnabled ?? false)}
          {box("codUntilCards", "Cash on delivery only until card payments are on", c?.codUntilCards ?? false)}
        </span>
        <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {res === "saved" ? <span style={{ color: "var(--green)" }}>Saved</span> : res ? <span className="err">{res}</span> : null}
          <button className="btn sm" disabled={pending}>{pending ? "Saving…" : c ? "Save" : "Add country"}</button>
        </span>
      </div>
    </form>
  );
}
