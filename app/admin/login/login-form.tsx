"use client";
import { useActionState } from "react";
import { login } from "../actions";

export function LoginForm() {
  const [err, act, pending] = useActionState(login, null);
  return (
    <form action={act} className="panel" style={{ display: "grid", gap: 12 }}>
      <label className="sm">Password<input name="password" type="password" autoComplete="current-password" required /></label>
      {err && <p className="err">{err}</p>}
      <button className="btn" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
