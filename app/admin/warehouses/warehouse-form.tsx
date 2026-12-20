"use client";
import { useActionState } from "react";
import { saveWarehouseAction } from "../stock-actions";

type W = { code: string; name: string; country: string; city: string; address: string; contact: string; cutoffTime: string; workingDays: string[]; active: boolean; setUp: boolean };
const DAY_LABEL: [string, string][] = [["mon", "Mon"], ["tue", "Tue"], ["wed", "Wed"], ["thu", "Thu"], ["fri", "Fri"], ["sat", "Sat"], ["sun", "Sun"]];

export function WarehouseForm({ w, serves }: { w: W | null; serves: string }) {
  const [res, act, pending] = useActionState(saveWarehouseAction, null);
  const f = (name: keyof W, label: string, extra?: object) => <label className="sm">{label}<input name={name} defaultValue={w ? String(w[name]) : ""} {...extra} /></label>;
  return (
    <form action={act} className="panel">
      <div className="row" style={{ marginBottom: 12, alignItems: "center" }}>
        <h3 style={{ margin: 0 }}>{w ? `${w.code}${w.name ? ` · ${w.name}` : ""}` : "Add a warehouse"}</h3>
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" name="active" defaultChecked={w?.active ?? true} style={{ width: 18, minHeight: 18 }} />In use</label>
      </div>
      {w && !w.setUp && <p className="off">This code is already used by a country or stock, but has no details yet. Add a name and save.</p>}
      {w && serves && <p className="date" style={{ marginTop: 0 }}>Ships to: {serves}</p>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(180px,1fr))", gap: 10 }}>
        {w ? <input type="hidden" name="code" value={w.code} /> : f("code", "Code, e.g. DXB-01", { required: true, maxLength: 20 })}
        {f("name", "Name", { required: true, maxLength: 80 })}
        {f("country", "Country code, e.g. AE", { maxLength: 2 })}
        {f("city", "City", { maxLength: 80 })}
        {f("contact", "Contact for couriers", { maxLength: 120 })}
        <label className="sm">Dispatch cut-off (Dubai time)<input name="cutoffTime" type="time" defaultValue={w?.cutoffTime ?? ""} /></label>
      </div>
      <fieldset className="adm-days">
        <legend className="sm">Working days (orders leave on these days)</legend>
        {DAY_LABEL.map(([d, label]) => (
          <label key={d} className="adm-check"><input type="checkbox" name="days" value={d} defaultChecked={w?.workingDays.includes(d) ?? false} /> {label}</label>
        ))}
      </fieldset>
      <label className="sm" style={{ marginTop: 10, display: "block" }}>Address<input name="address" defaultValue={w?.address ?? ""} maxLength={300} /></label>
      <div className="row" style={{ marginTop: 12, marginBottom: 0, alignItems: "center", justifyContent: "flex-end" }}>
        <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {res === "saved" ? <span style={{ color: "var(--green)" }}>Saved</span> : res ? <span className="err">{res}</span> : null}
          <button className="btn sm" disabled={pending}>{pending ? "Saving…" : w ? "Save" : "Add warehouse"}</button>
        </span>
      </div>
    </form>
  );
}
