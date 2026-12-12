"use client";
import { useActionState } from "react";
import Link from "next/link";
import { importAction } from "../../catalog-actions";

export function ImportForm({ currencies, uploads }: { currencies: string[]; uploads: boolean }) {
  const [res, act, pending] = useActionState(importAction, null);
  return (<>
    <form action={act} className="panel" style={{ display: "grid", gap: 12 }}>
      <label className="sm">CSV file<input type="file" name="file" accept=".csv,text/csv" required /></label>
      <label className="sm">Currency of the prices in a Shopify export
        <select className="f" name="currency" defaultValue={currencies[0] ?? "AED"}>{currencies.map((c) => <option key={c}>{c}</option>)}</select>
      </label>
      <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input type="checkbox" name="copyImages" defaultChecked={uploads} disabled={!uploads} style={{ width: 18, minHeight: 18 }} />
        Copy Shopify images into this store, so they keep working after you leave Shopify{!uploads && " (needs a Blob store in Vercel)"}
      </label>
      <button className="btn" disabled={pending}>{pending ? "Uploading… this can take a minute" : "Upload"}</button>
    </form>
    {res && "error" in res && <p className="err">{res.error}</p>}
    {res && !("error" in res) && (
      <div className="panel">
        <p style={{ marginTop: 0 }}><b>{res.created.length} added, {res.updated.length} updated, {res.skipped.length} skipped.</b> <Link href="/admin/products">See products</Link></p>
        {res.skipped.length > 0 && <><b>Skipped</b><ul>{res.skipped.map((s) => <li key={s}>{s}</li>)}</ul></>}
        {res.warnings.length > 0 && <><b>Check</b><ul>{res.warnings.map((s) => <li key={s}>{s}</li>)}</ul></>}
      </div>
    )}
  </>);
}
