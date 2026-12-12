"use client";
import { useActionState } from "react";
import type { Role } from "@/lib/admin-auth";
import { addMemberAction, memberAction, type TeamResult } from "../team-actions";

function LinkBox({ res, who }: { res: TeamResult; who?: string }) {
  if (!res) return null;
  if (res.error) return <p className="err">{res.error}</p>;
  if (!res.link) return null;
  return (
    <div className="off" style={{ margin: "12px 0 0" }}>
      <p style={{ marginTop: 0 }}>Send this setup link to {who ?? "them"}. It works once, for 72 hours, and won&apos;t be shown again.</p>
      <input readOnly value={res.link} onFocus={(e) => e.currentTarget.select()} style={{ width: "100%" }} />
    </div>
  );
}

const roles: [Role, string][] = [["ops", "Operations"], ["manager", "Manager"], ["owner", "Owner"]];

export function AddMember() {
  const [res, act, pending] = useActionState(addMemberAction, null);
  return (
    <form action={act} className="panel">
      <h3 style={{ marginTop: 0 }}>Add a person</h3>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))", gap: 10 }}>
        <label className="sm">Name<input name="name" required maxLength={80} /></label>
        <label className="sm">Work email<input name="email" type="email" required maxLength={200} /></label>
        <label className="sm">Role<select name="role" defaultValue="ops">{roles.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      </div>
      <button className="btn sm" style={{ marginTop: 12 }} disabled={pending}>{pending ? "Adding…" : "Add and get setup link"}</button>
      <LinkBox res={res} who={res?.who} />
    </form>
  );
}

type P = { id: number; name: string; email: string; role: Role; disabled: boolean; status: string; last: string };

export function MemberRow({ p }: { p: P }) {
  const [res, act, pending] = useActionState(memberAction, null);
  return (
    <tr>
      <td><strong>{p.name}</strong><br /><span className="date">{p.email}</span></td>
      <td>
        <form action={act} style={{ display: "flex", gap: 6 }}>
          <input type="hidden" name="id" value={p.id} /><input type="hidden" name="action" value="role" />
          <select name="role" defaultValue={p.role} disabled={pending}>{roles.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <button className="link" disabled={pending}>Change</button>
        </form>
      </td>
      <td>{p.status}</td>
      <td>{p.last}</td>
      <td style={{ minWidth: 220 }}>
        <form action={act} style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <input type="hidden" name="id" value={p.id} />
          <button className="link" name="action" value="reset" disabled={pending}>New setup link</button>
          <button className="link" name="action" value={p.disabled ? "enable" : "disable"} disabled={pending}>{p.disabled ? "Turn on" : "Turn off"}</button>
        </form>
        <LinkBox res={res} who={p.name} />
      </td>
    </tr>
  );
}
