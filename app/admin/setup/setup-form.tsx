"use client";
import { useActionState } from "react";
import { setupAction } from "../team-actions";

export function SetupForm({ token }: { token: string }) {
  const [err, act, pending] = useActionState(setupAction, null);
  return (
    <form action={act} className="panel" style={{ display: "grid", gap: 12 }}>
      <input type="hidden" name="token" value={token} />
      <label className="sm">New password<input name="password" type="password" autoComplete="new-password" minLength={12} required /></label>
      <label className="sm">Type it again<input name="again" type="password" autoComplete="new-password" minLength={12} required /></label>
      {err && <p className="err">{err}</p>}
      <button className="btn" disabled={pending}>{pending ? "Saving…" : "Save password"}</button>
    </form>
  );
}
