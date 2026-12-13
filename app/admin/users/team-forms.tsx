"use client";
import { useActionState, useState } from "react";
import { addMemberAction, memberAction, type TeamResult } from "../team-actions";

type Tab = { area: string; label: string };

function LinkBox({ res, who }: { res: TeamResult; who?: string }) {
  if (!res) return null;
  if (res.error) return <p className="err">{res.error}</p>;
  if (res.saved) return <p style={{ color: "var(--green)", margin: "6px 0 0" }}>Saved</p>;
  if (res.emailedTo) return <p style={{ color: "var(--green)", margin: "8px 0 0" }}>Emailed a setup link to {res.emailedTo}. It works once, for 72 hours.</p>;
  if (!res.link) return null;
  return (
    <div className="off" style={{ margin: "12px 0 0" }}>
      <p style={{ marginTop: 0 }}>Email isn&apos;t set up for the store yet, so send this setup link to {who ?? "them"} yourself. It works once, for 72 hours, and won&apos;t be shown again.</p>
      <input readOnly value={res.link} onFocus={(e) => e.currentTarget.select()} style={{ width: "100%" }} />
    </div>
  );
}

/** Owner switch plus a tick box per tab. Owners get every tab, so the boxes grey out. */
function Access({ tabs, owner, areas, disabled }: { tabs: Tab[]; owner: boolean; areas: string[]; disabled?: boolean }) {
  const [isOwner, setOwner] = useState(owner);
  const box = { width: 18, minHeight: 18 };
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input type="checkbox" name="owner" checked={isOwner} disabled={disabled} onChange={(e) => setOwner(e.target.checked)} style={box} />
        <strong>Owner</strong><span className="date">every tab, including Users</span>
      </label>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", opacity: isOwner ? 0.45 : 1 }}>
        {tabs.map((x) => (
          <label key={x.area} style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input type="checkbox" name="areas" value={x.area} defaultChecked={isOwner || areas.includes(x.area)} disabled={disabled || isOwner} style={box} />{x.label}
          </label>
        ))}
      </div>
    </div>
  );
}

export function AddMember({ tabs }: { tabs: Tab[] }) {
  const [res, act, pending] = useActionState(addMemberAction, null);
  return (
    <form action={act} className="panel">
      <h3 style={{ marginTop: 0 }}>Add a person</h3>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))", gap: 10, marginBottom: 12 }}>
        <label className="sm">Name<input name="name" required maxLength={80} /></label>
        <label className="sm">Work email<input name="email" type="email" required maxLength={200} /></label>
      </div>
      <p className="date" style={{ margin: "0 0 6px" }}>Tabs they can open</p>
      <Access tabs={tabs} owner={false} areas={["orders"]} />
      <button className="btn sm" style={{ marginTop: 12 }} disabled={pending}>{pending ? "Adding…" : "Add and email an invite"}</button>
      <LinkBox res={res} who={res?.who} />
    </form>
  );
}

type P = { id: number; name: string; email: string; owner: boolean; areas: string[]; disabled: boolean; status: string; last: string };

export function MemberRow({ p, tabs, self }: { p: P; tabs: Tab[]; self: boolean }) {
  const [res, act, pending] = useActionState(memberAction, null);
  const [res2, act2, pending2] = useActionState(memberAction, null);
  return (
    <tr>
      <td><strong>{p.name}</strong>{self && <span className="date"> (you)</span>}<br /><span className="date">{p.email}</span></td>
      <td style={{ minWidth: 320 }}>
        <form action={act}>
          <input type="hidden" name="id" value={p.id} /><input type="hidden" name="action" value="access" />
          <Access tabs={tabs} owner={p.owner} areas={p.areas} disabled={pending} />
          <button className="link" style={{ marginTop: 6 }} disabled={pending}>{pending ? "Saving…" : "Save access"}</button>
          <LinkBox res={res} />
        </form>
      </td>
      <td>{p.status}</td>
      <td>{p.last}</td>
      <td style={{ minWidth: 200 }}>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          {/* One form per button, each with its own hidden action, so the right one is always sent */}
          <form action={act2}>
            <input type="hidden" name="id" value={p.id} /><input type="hidden" name="action" value="reset" />
            <button className="link" disabled={pending2}>{p.status === "Waiting for setup" ? "Resend invite" : "Email a new setup link"}</button>
          </form>
          {!self && (
            <form action={act2}>
              <input type="hidden" name="id" value={p.id} /><input type="hidden" name="action" value={p.disabled ? "enable" : "disable"} />
              <button className="link" disabled={pending2}>{p.disabled ? "Turn on" : "Turn off"}</button>
            </form>
          )}
        </div>
        <LinkBox res={res2} who={p.name} />
      </td>
    </tr>
  );
}
