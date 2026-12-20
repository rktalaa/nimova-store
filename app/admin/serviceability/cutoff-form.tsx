"use client";
import { useActionState } from "react";
import { saveCutoffAction } from "../content-actions";

/** One store-wide time: orders placed before it leave the same day. */
export function CutoffForm({ cutoff }: { cutoff: string }) {
  const [res, act, pending] = useActionState(saveCutoffAction, null);
  return (
    <form action={act} className="panel">
      <h3 style={{ marginTop: 0 }}>Dispatch cut-off</h3>
      <p className="date" style={{ marginTop: 0 }}>Product pages show &ldquo;Order today, get it &hellip;&rdquo; with dates from each country&apos;s delivery days. Orders placed after this time (Gulf time, 24-hour clock) count their days from the next day. Days are calendar days, Fridays included.</p>
      <div className="row" style={{ marginBottom: 0, alignItems: "flex-end", gap: 10, justifyContent: "flex-start" }}>
        <label className="sm" style={{ maxWidth: 180 }}>Cut-off time<input name="cutoff" type="time" defaultValue={cutoff} required step={60} /></label>
        <button className="btn sm" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
        {res === "saved" ? <span style={{ color: "var(--green)" }}>Saved</span> : res ? <span className="err">{res}</span> : null}
      </div>
    </form>
  );
}
