"use client";
import { useActionState, useState } from "react";
import { saveDiscountAction } from "../discount-actions";

export type FormDiscount = {
  id: number; code: string; kind: "percent" | "fixed" | "free_shipping"; value: string; currency: string; minSubtotal: string; countries: string;
  startsAt: string; endsAt: string; usageLimit: string; oncePerEmail: boolean; firstOrderOnly: boolean; showOnSite: boolean; siteText: string; active: boolean; note: string; used: number; state: string;
};

export function DiscountForm({ d }: { d: FormDiscount | null }) {
  const [res, act, pending] = useActionState(saveDiscountAction, null);
  const [kind, setKind] = useState<FormDiscount["kind"]>(d?.kind ?? "percent");
  const box = (name: string, label: string, on: boolean) => (
    <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" name={name} defaultChecked={on} style={{ width: 18, minHeight: 18 }} />{label}</label>
  );
  const f = (name: keyof FormDiscount, label: string, extra?: object) => <label className="sm">{label}<input name={name} defaultValue={d ? String(d[name]) : ""} {...extra} /></label>;
  return (
    <form action={act} className="panel">
      <div className="row" style={{ marginBottom: 12, alignItems: "center" }}>
        <h3 style={{ margin: 0 }}>{d ? <>{d.code} <span className="st">{d.state}</span> <span className="date">used {d.used}{d.usageLimit ? ` of ${d.usageLimit}` : ""}</span></> : "Add a code"}</h3>
        {box("active", "On", d?.active ?? true)}
      </div>
      {d && <input type="hidden" name="id" value={d.id} />}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(170px,1fr))", gap: 10 }}>
        {f("code", "Code, e.g. WELCOME10", { required: true, maxLength: 40, style: { textTransform: "uppercase" } })}
        <label className="sm">Type
          <select name="kind" value={kind} onChange={(e) => setKind(e.target.value as FormDiscount["kind"])}>
            <option value="percent">Percent off</option><option value="fixed">Amount off</option><option value="free_shipping">Free delivery</option>
          </select>
        </label>
        {kind !== "free_shipping" && f("value", kind === "percent" ? "Percent, e.g. 10" : "Amount, e.g. 20", { inputMode: "decimal", required: true })}
        {f("currency", "Currency for amounts, e.g. AED", { maxLength: 3 })}
        {f("minSubtotal", "Minimum order (empty: none)", { inputMode: "decimal" })}
        {f("countries", "Countries, e.g. AE, SA (empty: all)")}
        {f("startsAt", "Starts", { type: "datetime-local" })}
        {f("endsAt", "Ends", { type: "datetime-local" })}
        {f("usageLimit", "Total uses (empty: no limit)", { inputMode: "numeric" })}
      </div>
      <div className="row" style={{ marginTop: 12, marginBottom: 0, gap: 18, flexWrap: "wrap", justifyContent: "flex-start" }}>
        {box("firstOrderOnly", "First order only (checks email and phone)", d?.firstOrderOnly ?? false)}
        {box("showOnSite", "Show in the offer strip at the top of the store", d?.showOnSite ?? false)}
      </div>
      <label className="sm" style={{ marginTop: 10, display: "block" }}>Offer strip words (empty: e.g. &ldquo;New here? Get 20% off your first order&rdquo;). The code is shown after them.<input name="siteText" defaultValue={d?.siteText ?? ""} maxLength={120} /></label>
      <label className="sm" style={{ marginTop: 10, display: "block" }}>Note for the team (not shown to shoppers)<input name="note" defaultValue={d?.note ?? ""} maxLength={300} /></label>
      <div className="row" style={{ marginTop: 12, marginBottom: 0, alignItems: "center" }}>
        {box("oncePerEmail", "One use per customer email", d?.oncePerEmail ?? false)}
        <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {res === "saved" ? <span style={{ color: "var(--green)" }}>Saved</span> : res ? <span className="err">{res}</span> : null}
          <button className="btn sm" disabled={pending}>{pending ? "Saving…" : d ? "Save" : "Add code"}</button>
        </span>
      </div>
    </form>
  );
}
