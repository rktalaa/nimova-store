"use client";
import { useActionState } from "react";
import { saveCountryAction } from "../content-actions";

type C = { code: string; name: string; currency: string; enabled: boolean; warehouseCode: string; tatMinDays: string; tatMaxDays: string; shippingFee: string; freeShippingOver: string; codEnabled: boolean; codFee: string; sortOrder: string };

export function CountryForm({ c, warehouses }: { c: C | null; warehouses: { code: string; name: string; active: boolean }[] }) {
  const [res, act, pending] = useActionState(saveCountryAction, null);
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
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))", gap: 10 }}>
        {c ? <input type="hidden" name="code" value={c.code} /> : f("code", "Country code, e.g. KW", { required: true, maxLength: 2 })}
        {f("name", "Name", { required: true })}
        {f("currency", "Currency, e.g. AED", { required: true, maxLength: 3 })}
        <label className="sm">Ships from warehouse
          <select name="warehouseCode" defaultValue={c?.warehouseCode ?? ""}>
            <option value="">None yet</option>
            {warehouses.map((w) => <option key={w.code} value={w.code}>{w.code}{w.name ? ` · ${w.name}` : ""}{w.active ? "" : " (off)"}</option>)}
            {c?.warehouseCode && !warehouses.some((w) => w.code === c.warehouseCode) && <option value={c.warehouseCode}>{c.warehouseCode}</option>}
          </select>
        </label>
        {f("tatMinDays", "Delivery: earliest day", { inputMode: "numeric" })}
        {f("tatMaxDays", "Delivery: latest day", { inputMode: "numeric" })}
        {f("shippingFee", "Delivery fee", { inputMode: "decimal" })}
        {f("freeShippingOver", "Free delivery from (empty: never)", { inputMode: "decimal" })}
        {f("codFee", "Cash on delivery fee", { inputMode: "decimal" })}
        {f("sortOrder", "Order in the country list", { inputMode: "numeric" })}
      </div>
      <div className="row" style={{ marginTop: 12, marginBottom: 0, alignItems: "center" }}>
        {box("codEnabled", "Offer cash on delivery", c?.codEnabled ?? false)}
        <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {res === "saved" ? <span style={{ color: "var(--green)" }}>Saved</span> : res ? <span className="err">{res}</span> : null}
          <button className="btn sm" disabled={pending}>{pending ? "Saving…" : c ? "Save" : "Add country"}</button>
        </span>
      </div>
    </form>
  );
}
