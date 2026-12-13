"use client";
import { useActionState } from "react";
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
            <input name="trackingNumber" placeholder="Tracking number" />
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
          <button className="btn alt sm" disabled={pending}>{n.label}</button>
        </form>
      ))}
      <form action={act}>
        <input type="hidden" name="number" value={number} /><input type="hidden" name="action" value="note" />
        <textarea name="note" rows={2} placeholder="Add an internal note" required />
        <button className="btn alt sm" disabled={pending}>Save note</button>
      </form>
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
