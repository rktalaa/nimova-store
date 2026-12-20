"use client";
import { useActionState, useEffect, useRef } from "react";
import { addRedirectAction } from "../../redirect-actions";

export function RedirectForm() {
  const [msg, action, pending] = useActionState(addRedirectAction, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (msg === "saved") ref.current?.reset(); }, [msg]);
  return (
    <form ref={ref} action={action} className="panel fields">
      <h2 className="w">Add a redirect</h2>
      <label className="sm">Old address<input name="from" placeholder="/pages/old-name" required /></label>
      <label className="sm">New address<input name="to" placeholder="/pages/new-name or https://…" required /></label>
      <label className="sm w">Note (optional)<input name="note" placeholder="e.g. old Shopify page" maxLength={200} /></label>
      {msg === "saved" ? <p className="off ok w" role="status">Saved. It works on the store now.</p> : msg ? <p className="off w" role="alert">{msg}</p> : null}
      <button className="btn w" disabled={pending} style={{ justifySelf: "start" }}>{pending ? "Saving…" : "Add redirect"}</button>
    </form>
  );
}
