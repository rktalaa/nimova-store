"use client";
import { useActionState } from "react";
import { login } from "../actions";

export function LoginForm({ master }: { master: boolean }) {
  const [err, act, pending] = useActionState(login, null);
  return (
    <form action={act} className="panel" style={{ display: "grid", gap: 12 }}>
      <label className="sm">Email<input name="email" type="email" autoComplete="username" maxLength={200} /></label>
      <label className="sm">Password<input name="password" type="password" autoComplete="current-password" required /></label>
      {master && <p className="date" style={{ margin: 0 }}>Owner: leave email empty and use the admin password from Vercel.</p>}
      {err && <p className="err">{err}</p>}
      <button className="btn" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
