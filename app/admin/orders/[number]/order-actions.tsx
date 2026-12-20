"use client";
import { useActionState, useState } from "react";
import { orderAction } from "../../actions";

type Next = { to: string; label: string };

export function OrderActions({ number, next, cashDue, paidByCard }: { number: string; next: Next[]; cashDue: boolean; paidByCard: boolean }) {
  const [err, act, pending] = useActionState(orderAction, null);
  const forward = next.filter((n) => n.to !== "cancelled" && n.to !== "returned");
  const back = next.filter((n) => n.to === "cancelled" || n.to === "returned");
  return (
    <div className="panel acts">
      <h3 style={{ margin: 0 }}>Next step</h3>
      {err && <p className="err">{err}</p>}
      {forward.map((n) => (
        <form key={n.to} action={act}>
          <input type="hidden" name="number" value={number} /><input type="hidden" name="action" value="move" /><input type="hidden" name="to" value={n.to} />
          {n.to === "shipped" && <>
            <input name="carrier" placeholder="Carrier, e.g. Aramex" required />
            <input name="trackingNumber" placeholder="Tracking number (AWB)" />
            <input name="trackingUrl" placeholder="Tracking link (https://…)" type="url" />
          </>}
          <button className="btn sm" disabled={pending}>{n.label}</button>
        </form>
      ))}
      {!forward.length && !back.length && <p className="date" style={{ margin: 0 }}>Nothing left to do on this order.</p>}
      {cashDue && (
        <form action={act}>
          <input type="hidden" name="number" value={number} /><input type="hidden" name="action" value="cash" />
          <button className="btn mint sm" disabled={pending}>Mark cash collected</button>
        </form>
      )}
      {back.map((n) => (
        <form key={n.to} action={act} onSubmit={(e) => { if (!confirm(`${n.label}? The customer gets an email.`)) e.preventDefault(); }}>
          <input type="hidden" name="number" value={number} /><input type="hidden" name="action" value="move" /><input type="hidden" name="to" value={n.to} />
          {paidByCard && <p className="date" style={{ margin: 0 }}>Paid by card: refund it in Stripe too. This button doesn&apos;t move money.</p>}
          {n.to === "returned" && <label className="adm-check"><input type="checkbox" name="restock" /> Put the items back in stock</label>}
          <button className="btn alt sm" disabled={pending}>{n.label}</button>
        </form>
      ))}
      <form action={act}>
        <input type="hidden" name="number" value={number} /><input type="hidden" name="action" value="resend" />
        <button className="link" disabled={pending}>Send the order confirmation email again</button>
      </form>
    </div>
  );
}

/** Picks the warehouse an order ships from, while it hasn't shipped. */
export function ShipsFrom({ number, current, options }: { number: string; current: string; options: { code: string; label: string }[] }) {
  const [err, act, pending] = useActionState(orderAction, null);
  return (
    <form action={act} className="panel acts">
      <h3 style={{ margin: 0 }}>Ships from</h3>
      {err && <p className="err">{err}</p>}
      <input type="hidden" name="number" value={number} /><input type="hidden" name="action" value="warehouse" />
      <select name="warehouseCode" defaultValue={current} aria-label="Warehouse">
        {!current && <option value="">Not set</option>}
        {options.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
      </select>
      <button className="btn alt sm" disabled={pending}>{pending ? "Saving…" : "Change warehouse"}</button>
    </form>
  );
}

type Note = { id: number; kind: string; body: string; by: string; when: string };

/** Notes on the order: internal ones for the team, and ones the customer sees on their order page. */
export function OrderNotes({ number, notes }: { number: string; notes: Note[] }) {
  const [err, act, pending] = useActionState(orderAction, null);
  const [kind, setKind] = useState<"internal" | "customer">("internal");
  return (
    <div className="panel acts">
      <h3 style={{ margin: 0 }}>Notes</h3>
      {notes.length ? (
        <ul className="adm-notes">
          {notes.map((n) => (
            <li key={n.id} className={n.kind === "customer" ? "cust" : undefined}>
              <span className="date">{n.kind === "customer" ? "For the customer" : "Internal"} · {n.by || "Team"} · {n.when}</span>
              <p>{n.body}</p>
            </li>
          ))}
        </ul>
      ) : <p className="date" style={{ margin: 0 }}>No notes yet.</p>}
      <form action={act}>
        <input type="hidden" name="number" value={number} /><input type="hidden" name="action" value="note" />
        <span className="adm-seg" role="radiogroup" aria-label="Who sees the note">
          <label><input type="radio" name="kind" value="internal" checked={kind === "internal"} onChange={() => setKind("internal")} /> Internal (team only)</label>
          <label><input type="radio" name="kind" value="customer" checked={kind === "customer"} onChange={() => setKind("customer")} /> Customer sees it</label>
        </span>
        <textarea name="note" rows={2} maxLength={1000} placeholder={kind === "internal" ? "Only the team sees this" : "Shown on the customer's order page. No email is sent."} required />
        {err && <p className="err">{err}</p>}
        <button className="btn alt sm" disabled={pending}>{pending ? "Saving…" : "Save note"}</button>
      </form>
    </div>
  );
}

/** Courier details of a shipped order, editable when the AWB was typed wrong or the courier changed. */
export function Shipment({ number, carrier, trackingNumber, trackingUrl }: { number: string; carrier: string; trackingNumber: string; trackingUrl: string }) {
  const [err, act, pending] = useActionState(orderAction, null);
  const [open, setOpen] = useState(false);
  return (
    <div>
      <h3>Shipment</h3>
      <p style={{ margin: 0 }}>{carrier || "No courier added"}{trackingNumber ? ` · AWB ${trackingNumber}` : ""}{trackingUrl ? <><br /><a href={trackingUrl} target="_blank" rel="noreferrer">Tracking page</a></> : null}</p>
      {!open ? <button type="button" className="link" onClick={() => setOpen(true)}>Change courier details</button> : (
        <form action={act} className="acts" style={{ marginTop: 8 }}>
          <input type="hidden" name="number" value={number} /><input type="hidden" name="action" value="tracking" />
          <input name="carrier" defaultValue={carrier} placeholder="Carrier, e.g. Aramex" required />
          <input name="trackingNumber" defaultValue={trackingNumber} placeholder="Tracking number (AWB)" />
          <input name="trackingUrl" defaultValue={trackingUrl} placeholder="Tracking link (https://…)" type="url" />
          {err && <p className="err">{err}</p>}
          <p className="date" style={{ margin: 0 }}>The customer isn&apos;t emailed about this change.</p>
          <span style={{ display: "flex", gap: 10 }}><button className="btn alt sm" disabled={pending}>Save</button><button type="button" className="link" onClick={() => setOpen(false)}>Cancel</button></span>
        </form>
      )}
    </div>
  );
}
